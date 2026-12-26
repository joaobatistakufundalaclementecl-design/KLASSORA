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
export const MAX_CLOUD_DB_VIDEO_BYTES = 65 * 1024 * 1024; // 65 MB (~150 chunks)
export const MAX_CLOUD_DB_MATERIAL_BYTES = 25 * 1024 * 1024; // 25 MB (~58 chunks)
const CHUNK_BINARY_BYTES = 450 * 1024; // ~600 KB base64 (< 1 MB Firestore doc limit)

export interface VideoSplitPart {
  partNumber: number;
  totalParts: number;
  startSeconds: number;
  endSeconds: number;
  durationMinutes: number;
  label: string;
}

export function formatSecondsMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatBytesReadable(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Automatically divides longer or heavier videos into 2 or 3 sequential parts
 * (or more if above 45 MB) so instructors never have lessons rejected for length.
 */
export function computeVideoSplitPlan(
  durationSeconds: number,
  sizeBytes: number
): VideoSplitPart[] {
  const safeDuration =
    Number.isFinite(durationSeconds) && durationSeconds > 0
      ? Math.round(durationSeconds)
      : Math.max(60, Math.round((sizeBytes / (1024 * 1024)) * 30));
  const mb = sizeBytes / (1024 * 1024);

  let numParts = 1;
  if (safeDuration <= 300 && mb <= 14) {
    numParts = 1;
  } else if (safeDuration <= 720 && mb <= 28) {
    numParts = 2;
  } else if (mb <= 45) {
    numParts = 3;
  } else {
    numParts = Math.max(3, Math.ceil(mb / 14));
  }

  if (numParts <= 1) {
    return [
      {
        partNumber: 1,
        totalParts: 1,
        startSeconds: 0,
        endSeconds: safeDuration,
        durationMinutes: Math.max(1, Math.round(safeDuration / 60)),
        label: `Parte única (${formatSecondsMmSs(0)}–${formatSecondsMmSs(safeDuration)})`,
      },
    ];
  }

  const partLength = safeDuration / numParts;
  const parts: VideoSplitPart[] = [];
  for (let i = 0; i < numParts; i++) {
    const startSeconds = Math.round(i * partLength);
    const endSeconds = i === numParts - 1 ? safeDuration : Math.round((i + 1) * partLength);
    const spanSeconds = Math.max(1, endSeconds - startSeconds);
    parts.push({
      partNumber: i + 1,
      totalParts: numParts,
      startSeconds,
      endSeconds,
      durationMinutes: Math.max(1, Math.round(spanSeconds / 60)),
      label: `Parte ${i + 1} de ${numParts} (${formatSecondsMmSs(startSeconds)}–${formatSecondsMmSs(endSeconds)})`,
    });
  }
  return parts;
}

/**
 * Resizes and compresses a course cover image in the browser to a compact JPEG data URL
 * so it saves safely inside Firestore (max ~320 KB, well under the 450 KB field rule).
 */
export async function compressCoverImage(file: File, maxBytes = 320_000): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um ficheiro de imagem válido (JPG, PNG ou WebP).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Não foi possível processar a imagem de capa.'));
    el.src = dataUrl;
  });

  const maxWidth = 1280;
  const maxHeight = 720;
  let width = img.naturalWidth || maxWidth;
  let height = img.naturalHeight || maxHeight;
  const ratio = Math.min(1, maxWidth / width, maxHeight / height);
  width = Math.max(1, Math.round(width * ratio));
  height = Math.max(1, Math.round(height * ratio));

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;

  let quality = 0.86;
  let output = '';
  for (let attempt = 0; attempt < 6; attempt++) {
    canvas.width = width;
    canvas.height = height;
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    output = canvas.toDataURL('image/jpeg', quality);
    if (output.length <= maxBytes) return output;
    if (quality > 0.54) {
      quality -= 0.1;
    } else {
      width = Math.max(320, Math.round(width * 0.82));
      height = Math.max(180, Math.round(height * 0.82));
      quality = 0.72;
    }
  }
  return output;
}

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
      `O ficheiro tem ${mb} MB. No armazenamento direto da plataforma o limite por ficheiro é ${limitMb} MB (para permitir divisão automática em 2 ou 3 partes). Para vídeos acima de ${limitMb} MB, comprima ligeiramente ou envie em duas gravações separadas.`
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
