import React, { useEffect, useRef, useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  BookOpen,
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  Network,
  Plus,
  Presentation,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { OperationType, db, handleFirestoreError } from '../firebase';
import { VirtualRoomMaterial, VirtualRoomMaterialCategory } from '../types';
import { formatDateTimePt, generateId } from '../utils/format';
import {
  UploadCancelHandle,
  resolvePlatformMediaBlob,
  uploadPlatformMedia,
} from '../utils/mediaStorage';

interface VirtualRoomMaterialsPanelProps {
  roomId: string;
  currentUserId: string;
  currentUserName: string;
  canManage: boolean; // Instructor of the room or Main Admin
  materials: VirtualRoomMaterial[];
}

const CATEGORY_META: Record<
  VirtualRoomMaterialCategory,
  { label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }
> = {
  book: { label: 'Livro / Apostila', shortLabel: 'Livros', icon: BookOpen },
  diagram: { label: 'Esquema / Diagrama', shortLabel: 'Esquemas', icon: Network },
  image: { label: 'Imagem de Apoio', shortLabel: 'Imagens', icon: ImageIcon },
  slides: { label: 'Slides / Apresentação', shortLabel: 'Slides', icon: Presentation },
  notes: { label: 'Apontamentos / Exercícios', shortLabel: 'Notas', icon: FileText },
};

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isImageMaterial(mat: VirtualRoomMaterial): boolean {
  if (mat.contentType.startsWith('image/')) return true;
  return /\.(png|jpe?g|webp|gif|svg)$/i.test(mat.fileName);
}

function isPdfMaterial(mat: VirtualRoomMaterial): boolean {
  if (mat.contentType === 'application/pdf') return true;
  return /\.pdf$/i.test(mat.fileName);
}

export const VirtualRoomMaterialsPanel: React.FC<VirtualRoomMaterialsPanelProps> = ({
  roomId,
  currentUserId,
  currentUserName,
  canManage,
  materials,
}) => {
  const [filterCat, setFilterCat] = useState<'all' | VirtualRoomMaterialCategory>('all');
  const [showForm, setShowForm] = useState(false);

  // Upload form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<VirtualRoomMaterialCategory>('diagram');
  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const cancelRef = useRef<UploadCancelHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Inline delete confirm state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Preview / Download state
  const [previewItem, setPreviewItem] = useState<{
    material: VirtualRoomMaterial;
    objectUrl: string;
    isObjectUrl: boolean;
  } | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Local image preview cleanup
  useEffect(() => {
    if (!selectedFile || !selectedFile.type.startsWith('image/')) {
      setLocalPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setLocalPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedFile]);

  // Modal Escape key + objectUrl cleanup
  useEffect(() => {
    if (!previewItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewItem.isObjectUrl) URL.revokeObjectURL(previewItem.objectUrl);
        setPreviewItem(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewItem]);

  useEffect(() => {
    return () => {
      cancelRef.current?.cancel();
    };
  }, []);

  const closePreview = () => {
    if (previewItem?.isObjectUrl) {
      URL.revokeObjectURL(previewItem.objectUrl);
    }
    setPreviewItem(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    if (!title.trim()) {
      const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setTitle(baseName.slice(0, 140));
    }
    // Auto-suggest category from file type
    if (file.type.startsWith('image/')) {
      setCategory((prev) => (prev === 'diagram' || prev === 'image' ? prev : 'image'));
    } else if (/\.epub$/i.test(file.name)) {
      setCategory('book');
    } else if (/\.pptx?$/i.test(file.name)) {
      setCategory('slides');
    }
  };

  const handleSubmitMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    setFormError(null);
    setFormSuccess(null);

    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      setFormError('Indique um título com pelo menos 2 caracteres.');
      return;
    }
    if (!selectedFile) {
      setFormError('Selecione um ficheiro (livro, PDF, esquema ou imagem).');
      return;
    }

    setUploading(true);
    setProgress(2);
    try {
      const uploaded = await uploadPlatformMedia({
        ownerId: currentUserId,
        file: selectedFile,
        fileName: selectedFile.name,
        kind: 'material',
        onProgress: setProgress,
        registerCancel: (handle) => {
          cancelRef.current = handle;
        },
      });

      const materialId = generateId('VMAT');
      const cleanDesc = description.trim().slice(0, 800);
      const docPayload: Record<string, unknown> = {
        id: materialId,
        roomId,
        uploaderId: currentUserId,
        uploaderName: currentUserName.trim().slice(0, 120) || 'Formador',
        title: cleanTitle.slice(0, 160),
        category,
        fileUrl: uploaded.url.slice(0, 500),
        fileName: uploaded.fileName.slice(0, 200),
        contentType: (selectedFile.type || 'application/octet-stream').slice(0, 120),
        sizeBytes: Math.max(1, Math.min(26214400, selectedFile.size)),
        createdAt: serverTimestamp(),
      };
      if (cleanDesc) {
        docPayload.description = cleanDesc;
      }

      await setDoc(doc(db, 'virtualRooms', roomId, 'materials', materialId), docPayload);

      setTitle('');
      setDescription('');
      setSelectedFile(null);
      setProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setShowForm(false);
      setFormSuccess('Material publicado! Todos os alunos autorizados da sala já podem ver.');
      window.setTimeout(() => setFormSuccess(null), 4000);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Não foi possível enviar o material de apoio.';
      setFormError(msg);
      if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
        try {
          handleFirestoreError(err, OperationType.CREATE, `virtualRooms/${roomId}/materials`);
        } catch {
          // already surfaced via formError
        }
      }
    } finally {
      cancelRef.current = null;
      setUploading(false);
    }
  };

  const handlePreview = async (mat: VirtualRoomMaterial) => {
    setActionError(null);
    setPreviewLoadingId(mat.id);
    try {
      const resolved = await resolvePlatformMediaBlob(mat.fileUrl);
      if (previewItem?.isObjectUrl) {
        URL.revokeObjectURL(previewItem.objectUrl);
      }
      setPreviewItem({
        material: mat,
        objectUrl: resolved.objectUrl,
        isObjectUrl: resolved.isObjectUrl,
      });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Não foi possível abrir a pré-visualização.'
      );
    } finally {
      setPreviewLoadingId(null);
    }
  };

  const handleDownload = async (mat: VirtualRoomMaterial) => {
    setActionError(null);
    setDownloadingId(mat.id);
    try {
      const resolved = await resolvePlatformMediaBlob(mat.fileUrl);
      const a = document.createElement('a');
      a.href = resolved.objectUrl;
      a.download = mat.fileName || 'material';
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (resolved.isObjectUrl) {
        window.setTimeout(() => URL.revokeObjectURL(resolved.objectUrl), 15000);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Não foi possível descarregar o ficheiro.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (mat: VirtualRoomMaterial) => {
    if (!canManage) return;
    setActionError(null);
    setDeletingId(mat.id);
    try {
      await deleteDoc(doc(db, 'virtualRooms', roomId, 'materials', mat.id));
      if (mat.fileUrl.startsWith('klmedia://')) {
        const mediaId = mat.fileUrl.slice('klmedia://'.length).trim();
        if (mediaId) {
          void deleteDoc(doc(db, 'courseMedia', mediaId)).catch(() => {});
        }
      }
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError('Não foi possível remover o material. Verifique a sua ligação.');
      try {
        handleFirestoreError(
          err,
          OperationType.DELETE,
          `virtualRooms/${roomId}/materials/${mat.id}`
        );
      } catch {
        // surfaced cleanly via actionError
      }
    } finally {
      setDeletingId(null);
    }
  };

  const filtered =
    filterCat === 'all' ? materials : materials.filter((m) => m.category === filterCat);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Header strip */}
      <div className="px-3 py-2.5 border-b border-slate-100 bg-slate-50/70 space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-slate-900">Materiais de Apoio</p>
            <p className="text-[10px] text-slate-500">
              Livros, esquemas, imagens e apontamentos da sala
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => {
                setShowForm((v) => !v);
                setFormError(null);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#0F766E] hover:bg-[#0D625B] text-white shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showForm ? 'Fechar' : 'Adicionar'}</span>
            </button>
          )}
        </div>

        {/* Filter chips */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setFilterCat('all')}
            className={`px-2 py-1 rounded text-[10px] font-semibold whitespace-nowrap cursor-pointer ${
              filterCat === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            Todos ({materials.length})
          </button>
          {(['book', 'diagram', 'image', 'slides', 'notes'] as const).map((cat) => {
            const count = materials.filter((m) => m.category === cat).length;
            if (count === 0 && filterCat !== cat) return null;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`px-2 py-1 rounded text-[10px] font-semibold whitespace-nowrap cursor-pointer ${
                  filterCat === cat
                    ? 'bg-[#0F766E] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {CATEGORY_META[cat].shortLabel} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-slate-50/40">
        {formSuccess && (
          <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-medium text-emerald-900">
            {formSuccess}
          </div>
        )}
        {actionError && (
          <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-[11px] font-medium text-red-700 flex items-center justify-between gap-2">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="text-red-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Upload Form (Instructor / Main Admin only) */}
        {canManage && showForm && (
          <form
            onSubmit={handleSubmitMaterial}
            className="bg-white border border-[#0F766E]/40 rounded-xl p-3 space-y-2.5 shadow-xs"
          >
            <p className="text-[11px] font-bold text-[#0F766E]">
              Publicar Novo Material para os Alunos
            </p>

            <div>
              <label className="block text-[10px] font-semibold text-slate-700 mb-1">
                Tipo de Material
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as VirtualRoomMaterialCategory)}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
              >
                <option value="book">Livro / Apostila (PDF, EPUB, DOC)</option>
                <option value="diagram">Esquema / Diagrama (Imagem ou PDF)</option>
                <option value="image">Imagem de Apoio (PNG, JPG, WEBP)</option>
                <option value="slides">Slides / Apresentação (PDF, PPTX)</option>
                <option value="notes">Apontamentos / Exercícios</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-700 mb-1">
                Título
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Esquema do Fluxo de Caixa · Capítulo 1"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-700 mb-1">
                Explicação breve (opcional)
              </label>
              <textarea
                rows={2}
                maxLength={800}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explique o que os alunos devem observar neste livro, esquema ou imagem..."
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E] resize-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-700 mb-1">
                Ficheiro (até 12 MB na plataforma)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf,.epub,.doc,.docx,.ppt,.pptx,.txt"
                onChange={handleFileChange}
                className="w-full text-[11px] text-slate-600 file:mr-2.5 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[11px] file:font-semibold file:bg-emerald-50 file:text-[#0F766E] hover:file:bg-emerald-100 cursor-pointer"
              />
              {selectedFile && (
                <p className="text-[10px] text-slate-500 mt-1 truncate">
                  {selectedFile.name} · {formatFileSize(selectedFile.size)}
                </p>
              )}
              {localPreviewUrl && (
                <div className="mt-2 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 max-h-36 flex items-center justify-center">
                  <img
                    src={localPreviewUrl}
                    alt="Pré-visualização"
                    className="max-h-36 w-auto object-contain"
                  />
                </div>
              )}
            </div>

            {uploading && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-medium text-[#0F766E]">
                  <span>A enviar material... {progress}%</span>
                  <button
                    type="button"
                    onClick={() => cancelRef.current?.cancel()}
                    className="text-red-600 hover:underline cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
                <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0F766E] transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {formError && (
              <p className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={uploading}
                onClick={() => setShowForm(false)}
                className="px-3 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[11px] font-semibold bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 text-white rounded-lg cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? 'A enviar...' : 'Publicar na Sala'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Materials List */}
        {filtered.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-2">
            <BookOpen className="w-7 h-7 text-slate-300 mx-auto" />
            <p className="text-xs font-semibold text-slate-700">
              {materials.length === 0
                ? 'Ainda não há materiais de apoio nesta sala'
                : 'Nenhum material nesta categoria'}
            </p>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {canManage
                ? 'Clique em "Adicionar" para partilhar livros em PDF, esquemas, imagens explicativas ou apontamentos com os alunos.'
                : 'Os livros, esquemas e imagens publicados pelo formador aparecerão aqui imediatamente.'}
            </p>
          </div>
        ) : (
          filtered.map((mat) => {
            const meta = CATEGORY_META[mat.category] || CATEGORY_META.notes;
            const Icon = meta.icon;
            const canPreview = isImageMaterial(mat) || isPdfMaterial(mat);
            const isConfirming = confirmDeleteId === mat.id;

            return (
              <div
                key={mat.id}
                className="bg-white border border-slate-200 rounded-xl p-3 space-y-2"
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#0F766E] shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold text-[#0F766E]">
                        {meta.label}
                      </span>
                      <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                        {formatFileSize(mat.sizeBytes)}
                      </span>
                    </div>
                    <h4 className="text-xs font-bold text-slate-900 leading-snug break-words">
                      {mat.title}
                    </h4>
                    {mat.description && (
                      <p className="text-[11px] text-slate-600 leading-relaxed break-words">
                        {mat.description}
                      </p>
                    )}
                    <p className="text-[10px] text-slate-400 truncate">
                      {mat.fileName} · {mat.uploaderName} · {formatDateTimePt(mat.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                  {canPreview && (
                    <button
                      type="button"
                      disabled={previewLoadingId === mat.id}
                      onClick={() => handlePreview(mat)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 text-white cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{previewLoadingId === mat.id ? 'A abrir...' : 'Visualizar'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={downloadingId === mat.id}
                    onClick={() => handleDownload(mat)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{downloadingId === mat.id ? 'A baixar...' : 'Descarregar'}</span>
                  </button>

                  {canManage && !isConfirming && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(mat.id)}
                      aria-label="Remover material"
                      className="ml-auto p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {canManage && isConfirming && (
                    <div className="ml-auto inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={deletingId === mat.id}
                        onClick={() => handleDelete(mat)}
                        className="px-2 py-1 text-[10px] font-semibold bg-red-600 hover:bg-red-700 text-white rounded cursor-pointer"
                      >
                        {deletingId === mat.id ? '...' : 'Confirmar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 text-[10px] font-medium bg-slate-100 text-slate-600 rounded cursor-pointer"
                      >
                        Não
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* In-Room Material Preview Modal (Images / Diagrams / PDFs) */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 p-4 flex items-center justify-center"
          onClick={closePreview}
        >
          <div
            className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#0F766E]">
                  {CATEGORY_META[previewItem.material.category]?.label || 'Material de Apoio'}
                </p>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {previewItem.material.title}
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownload(previewItem.material)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0F766E] hover:bg-[#0D625B] text-white cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descarregar</span>
                </button>
                <button
                  type="button"
                  onClick={closePreview}
                  aria-label="Fechar pré-visualização"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {previewItem.material.description && (
              <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs text-slate-600 shrink-0">
                {previewItem.material.description}
              </div>
            )}

            <div className="flex-1 overflow-auto bg-slate-900 flex items-center justify-center p-4 min-h-[300px]">
              {isImageMaterial(previewItem.material) ? (
                <img
                  src={previewItem.objectUrl}
                  alt={previewItem.material.title}
                  className="max-w-full max-h-[72vh] object-contain rounded-lg bg-white"
                />
              ) : isPdfMaterial(previewItem.material) ? (
                <iframe
                  src={previewItem.objectUrl}
                  title={previewItem.material.title}
                  className="w-full h-[72vh] bg-white rounded-lg"
                />
              ) : (
                <div className="text-center text-white space-y-3 p-6">
                  <FileText className="w-10 h-10 text-emerald-400 mx-auto" />
                  <p className="text-sm font-semibold">{previewItem.material.fileName}</p>
                  <p className="text-xs text-slate-300">
                    Clique em Descarregar para abrir este ficheiro no seu dispositivo.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
