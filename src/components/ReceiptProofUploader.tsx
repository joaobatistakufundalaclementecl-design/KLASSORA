import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Eye, FileText, Loader2, Paperclip, Trash2, UploadCloud } from 'lucide-react';
import { resolvePlatformMediaBlob, uploadPlatformMedia, UploadCancelHandle } from '../utils/mediaStorage';

interface ReceiptProofUploaderProps {
  ownerId: string;
  proofUrl: string;
  proofFileName: string;
  onChange: (next: { proofUrl: string; proofFileName: string }) => void;
  label?: string;
  helperText?: string;
  required?: boolean;
}

export const ReceiptProofUploader: React.FC<ReceiptProofUploaderProps> = ({
  ownerId,
  proofUrl,
  proofFileName,
  onChange,
  label = 'Comprovativo de Transferência Bancária (Obrigatório)',
  helperText = 'Anexe foto, captura de ecrã ou PDF do comprovativo (BFA, BIC, Multicaixa Express). Será enviado diretamente ao Administrador Principal.',
  required = true,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const cancelHandleRef = useRef<UploadCancelHandle | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [previewObjectUrl, setPreviewObjectUrl] = useState('');
  const [previewContentType, setPreviewContentType] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    return () => {
      if (previewObjectUrl && previewObjectUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewObjectUrl);
      }
    };
  }, [previewObjectUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setUploading(true);
    setProgress(2);

    try {
      const result = await uploadPlatformMedia({
        ownerId,
        file,
        fileName: file.name,
        kind: 'receipt',
        onProgress: (pct) => setProgress(pct),
        registerCancel: (handle) => {
          cancelHandleRef.current = handle;
        },
      });
      onChange({
        proofUrl: result.url,
        proofFileName: result.fileName,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível carregar o comprovativo.'
      );
    } finally {
      setUploading(false);
      cancelHandleRef.current = null;
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handlePreview = async () => {
    if (!proofUrl) return;
    setError('');
    try {
      const resolved = await resolvePlatformMediaBlob(proofUrl);
      if (previewObjectUrl && previewObjectUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewObjectUrl);
      }
      setPreviewObjectUrl(resolved.objectUrl);
      setPreviewContentType(resolved.contentType || '');
      setPreviewOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível abrir o comprovativo.');
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-stone-700">
          {label} {required ? <span className="text-red-600">*</span> : null}
        </label>
        {proofUrl && (
          <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
            <CheckCircle2 className="h-3 w-3" /> Anexado
          </span>
        )}
      </div>

      <p className="text-[11px] text-stone-500">{helperText}</p>

      {!proofUrl ? (
        <div className="rounded-lg border-2 border-dashed border-stone-300 bg-white p-4 text-center">
          <input
            ref={inputRef}
            type="file"
            accept="image/*,.pdf,application/pdf"
            onChange={handleFileChange}
            disabled={uploading}
            className="hidden"
          />

          {uploading ? (
            <div className="space-y-2">
              <div className="flex items-center justify-center gap-2 text-xs font-semibold text-emerald-800">
                <Loader2 className="h-4 w-4 animate-spin" />
                A enviar comprovativo para a plataforma... {progress}%
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200">
                <div
                  className="h-full bg-emerald-700 transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <button
                type="button"
                onClick={() => cancelHandleRef.current?.cancel()}
                className="text-xs font-semibold text-red-600 underline"
              >
                Cancelar envio
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800"
            >
              <UploadCloud className="h-4 w-4" />
              Selecionar Comprovativo (Foto ou PDF)
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Paperclip className="h-4 w-4 shrink-0 text-emerald-700" />
            <span className="truncate font-semibold text-emerald-950">
              {proofFileName || 'Comprovativo anexado'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePreview}
              className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <Eye className="h-3.5 w-3.5" /> Pré-visualizar
            </button>
            <button
              type="button"
              onClick={() => onChange({ proofUrl: '', proofFileName: '' })}
              className="inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remover
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="rounded bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      {previewOpen && previewObjectUrl && (
        <div className="rounded-lg border border-stone-200 bg-white p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-700">
            <span className="flex items-center gap-1.5">
              <FileText className="h-4 w-4 text-emerald-700" />
              Pré-visualização do Comprovativo
            </span>
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              className="text-stone-500 hover:text-stone-900"
            >
              Fechar
            </button>
          </div>
          {previewContentType.includes('pdf') ||
          proofFileName.toLowerCase().endsWith('.pdf') ? (
            <div className="flex items-center justify-between rounded bg-stone-50 p-3 text-xs">
              <span>Ficheiro PDF pronto para visualização.</span>
              <a
                href={previewObjectUrl}
                download={proofFileName || 'comprovativo.pdf'}
                className="rounded bg-emerald-700 px-3 py-1.5 font-bold text-white"
              >
                Descarregar PDF
              </a>
            </div>
          ) : (
            <img
              src={previewObjectUrl}
              alt={proofFileName || 'Comprovativo de transferência'}
              className="max-h-56 w-full rounded border border-stone-200 object-contain bg-stone-50"
            />
          )}
        </div>
      )}
    </div>
  );
};
