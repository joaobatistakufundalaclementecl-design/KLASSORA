import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { db, storage } from '../firebase';
import { generateId } from './format';

export const MAX_STORAGE_VIDEO_BYTES = 250 * 1024 * 1024;
export const MAX_STORAGE_MATERIAL_BYTES = 25 * 1024 * 1024;
export const MAX_CLOUD_DB_VIDEO_BYTES = 18 * 1024 * 1024; // 18 MB (~41 chunks)
export const MAX_CLOUD_DB_MATERIAL_BYTES = 12 * 1024 * 1024; // 12 MB
const CHUNK_BINARY_BYTES = 450 * 1024; // ~600 KB base64 (< 1 MB Firestore doc limit)

let storageUnavailableInSession = false;

interface CachedBlobEntry {
  blob: Blob;
  fileName: string;
  contentType: string;
}

const mediaBlobCache = new Map<string, CachedBlobEntry>();

function cacheMediaBlob(mediaId: string, entry: CachedBlobEntry) {
  if (mediaBlobCache.size >= 6) {
    const oldestKey = mediaBlobCache.keys().next().value;
    if (oldestKey) mediaBlobCache.delete(oldestKey);
  }
  mediaBlobCache.set(mediaId, entry);
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'ficheiro';
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const sliceSize = 0x8000;
  for (let i = 0; i < bytes.length; i += sliceSize) {
    const chunk = bytes.subarray(i, i + sliceSize);
    binary += String.fromCharCode.apply(null, Array.from(chunk));
  }
  return btoa(binary);
}

function base64ToUint8(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function isStorageProvisioningError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  return (
    code === 'storage/unknown' ||
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found' ||
    code === 'storage/unauthorized' ||
    code === 'storage/unauthenticated' ||
    code === 'storage/retry-limit-exceeded'
  );
}

export interface UploadCancelHandle {
  cancel: () => void;
}

async function tryFirebaseStorageUpload(
  ownerId: string,
  file: Blob,
  fileName: string,
  kind: 'video' | 'material' | 'receipt',
  contentType: string,
  onProgress: (pct: number) => void,
  registerCancel: (handle: UploadCancelHandle) => void
): Promise<string> {
  const folder = kind === 'video' ? 'courses' : kind === 'receipt' ? 'receipts' : 'materials';
  const prefix = kind === 'video' ? 'VID' : kind === 'receipt' ? 'REC' : 'MAT';
  const storagePath = `${folder}/${ownerId}/${generateId(prefix)}_${sanitizeFileName(fileName)}`;
  const storageRef = ref(storage, storagePath);

  return new Promise<string>((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, { contentType });
    registerCancel({
      cancel: () => {
        task.cancel();
      },
    });

    task.on(
      'state_changed',
      (snap) => {
        const pct =
          snap.totalBytes > 0 ? Math.round((snap.bytesTransferred / snap.totalBytes) * 100) : 5;
        onProgress(Math.max(1, Math.min(99, pct)));
      },
      (err) => {
        reject(err);
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          onProgress(100);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

async function uploadChunkedToFirestore(
  ownerId: string,
  file: Blob,
  fileName: string,
  kind: 'video' | 'material' | 'receipt',
  contentType: string,
  onProgress: (pct: number) => void,
  registerCancel: (handle: UploadCancelHandle) => void
): Promise<string> {
  const maxBytes = kind === 'video' ? MAX_CLOUD_DB_VIDEO_BYTES : MAX_CLOUD_DB_MATERIAL_BYTES;
  if (file.size > maxBytes) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    const limitMb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(
      `O ficheiro tem ${mb} MB. No armazenamento direto da plataforma o limite atual é ${limitMb} MB por ficheiro. Dica: grave a aula em partes menores ou comprima o vídeo antes de enviar (para ficheiros até 250 MB, ative o Firebase Storage na Consola).`
    );
  }

  let cancelled = false;
  registerCancel({
    cancel: () => {
      cancelled = true;
    },
  });

  const mediaId = generateId(kind === 'video' ? 'MED' : kind === 'receipt' ? 'REC' : 'MAT');
  const totalBytes = Math.max(1, file.size);
  const chunkCount = Math.max(1, Math.ceil(totalBytes / CHUNK_BINARY_BYTES));

  onProgress(2);

  await setDoc(doc(db, 'courseMedia', mediaId), {
    id: mediaId,
    ownerId,
    kind,
    fileName:
      fileName.slice(0, 200) ||
      (kind === 'video' ? 'aula.mp4' : kind === 'receipt' ? 'comprovativo.pdf' : 'material.pdf'),
    contentType: contentType.slice(0, 120),
    chunkCount,
    totalBytes,
    createdAt: serverTimestamp(),
  });

  try {
    let completedChunks = 0;
    const batchConcurrency = 3;

    for (let startIdx = 0; startIdx < chunkCount; startIdx += batchConcurrency) {
      if (cancelled) {
        throw new Error('Envio cancelado pelo utilizador.');
      }

      const endIdx = Math.min(chunkCount, startIdx + batchConcurrency);
      const writes: Promise<void>[] = [];

      for (let i = startIdx; i < endIdx; i++) {
        const byteStart = i * CHUNK_BINARY_BYTES;
        const byteEnd = Math.min(totalBytes, byteStart + CHUNK_BINARY_BYTES);
        const chunkSlice = file.slice(byteStart, byteEnd);

        writes.push(
          (async () => {
            const buffer = await chunkSlice.arrayBuffer();
            if (cancelled) return;
            const base64 = uint8ToBase64(new Uint8Array(buffer));
            const chunkId = `CHK_${String(i).padStart(4, '0')}`;
            await setDoc(doc(db, 'courseMedia', mediaId, 'chunks', chunkId), {
              id: chunkId,
              index: i,
              data: base64,
            });
            completedChunks += 1;
            onProgress(Math.max(5, Math.min(99, Math.round((completedChunks / chunkCount) * 100))));
          })()
        );
      }

      await Promise.all(writes);
    }

    if (cancelled) {
      throw new Error('Envio cancelado pelo utilizador.');
    }

    cacheMediaBlob(mediaId, {
      blob: file,
      fileName,
      contentType,
    });

    onProgress(100);
    return `klmedia://${mediaId}`;
  } catch (err) {
    // Cleanup metadata if upload failed or was cancelled
    deleteDoc(doc(db, 'courseMedia', mediaId)).catch(() => {});
    throw err;
  }
}

export async function uploadPlatformMedia(params: {
  ownerId: string;
  file: Blob;
  fileName: string;
  kind: 'video' | 'material' | 'receipt';
  onProgress: (pct: number) => void;
  registerCancel: (handle: UploadCancelHandle) => void;
}): Promise<{ url: string; fileName: string; storageBackend: 'firebase_storage' | 'klassora_cloud_db' }> {
  const { ownerId, file, fileName, kind, onProgress, registerCancel } = params;
  const maxStorageBytes = kind === 'video' ? MAX_STORAGE_VIDEO_BYTES : MAX_STORAGE_MATERIAL_BYTES;
  if (file.size > maxStorageBytes) {
    const limitMb = Math.round(maxStorageBytes / (1024 * 1024));
    throw new Error(`O ficheiro excede o limite máximo de ${limitMb} MB.`);
  }

  const contentType =
    file.type || (kind === 'video' ? 'video/mp4' : 'application/octet-stream');

  if (!storageUnavailableInSession) {
    try {
      const url = await tryFirebaseStorageUpload(
        ownerId,
        file,
        fileName,
        kind,
        contentType,
        onProgress,
        registerCancel
      );
      return { url, fileName, storageBackend: 'firebase_storage' };
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code === 'storage/canceled') {
        throw new Error('Envio cancelado pelo utilizador.');
      }
      if (!isStorageProvisioningError(err)) {
        throw err instanceof Error ? err : new Error('Não foi possível enviar o ficheiro.');
      }
      // Firebase Storage not provisioned on project -> fall back seamlessly to KLASSORA Cloud DB
      storageUnavailableInSession = true;
    }
  }

  const cloudUrl = await uploadChunkedToFirestore(
    ownerId,
    file,
    fileName,
    kind,
    contentType,
    onProgress,
    registerCancel
  );
  return { url: cloudUrl, fileName, storageBackend: 'klassora_cloud_db' };
}

export async function resolvePlatformMediaBlob(mediaUrl: string): Promise<{
  objectUrl: string;
  isObjectUrl: boolean;
  fileName?: string;
  contentType?: string;
}> {
  if (!mediaUrl || !mediaUrl.startsWith('klmedia://')) {
    return { objectUrl: mediaUrl, isObjectUrl: false };
  }

  const mediaId = mediaUrl.slice('klmedia://'.length).trim();
  const cached = mediaBlobCache.get(mediaId);
  if (cached) {
    return {
      objectUrl: URL.createObjectURL(cached.blob),
      isObjectUrl: true,
      fileName: cached.fileName,
      contentType: cached.contentType,
    };
  }

  const metaSnap = await getDoc(doc(db, 'courseMedia', mediaId));
  if (!metaSnap.exists()) {
    throw new Error('Ficheiro da aula não encontrado na base de dados.');
  }

  const meta = metaSnap.data();
  const fileName = String(meta.fileName || 'aula');
  const contentType = String(meta.contentType || 'video/mp4');

  const chunksSnap = await getDocs(
    query(collection(db, 'courseMedia', mediaId, 'chunks'), orderBy('index', 'asc'))
  );

  const parts: ArrayBuffer[] = [];
  chunksSnap.docs.forEach((d) => {
    const raw = d.data().data;
    if (typeof raw === 'string' && raw.length > 0) {
      const u8 = base64ToUint8(raw);
      const copy = new Uint8Array(u8.byteLength);
      copy.set(u8);
      parts.push(copy.buffer);
    }
  });

  const blob = new Blob(parts, { type: contentType });
  cacheMediaBlob(mediaId, { blob, fileName, contentType });

  return {
    objectUrl: URL.createObjectURL(blob),
    isObjectUrl: true,
    fileName,
    contentType,
  };
}
