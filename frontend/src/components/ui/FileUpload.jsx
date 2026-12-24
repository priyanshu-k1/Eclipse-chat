/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Check,
  CircleAlert,
  File as FileIcon,
  FileArchive,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Music,
  Presentation,
  Send,
  Upload,
  Video,
  X,
} from 'lucide-react';

/* eslint-disable react-hooks/set-state-in-effect */
const API_BASE = `${import.meta.env.VITE_API_URL || "http://localhost:5001"}/api`;

const formatFileSize = (bytes) => {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  return `${Math.round((bytes / Math.pow(k, i)) * 100) / 100} ${sizes[i]}`;
};

const getFileIcon = (type = '') => {
  if (type.startsWith('image/')) return ImageIcon;
  if (type.startsWith('video/')) return Video;
  if (type.startsWith('audio/')) return Music;
  if (type.includes('pdf') || type.includes('word') || type.includes('document') || type.startsWith('text/')) return FileText;
  if (type.includes('sheet') || type.includes('excel')) return FileSpreadsheet;
  if (type.includes('presentation') || type.includes('powerpoint')) return Presentation;
  if (type.includes('zip') || type.includes('rar') || type.includes('7z')) return FileArchive;
  return FileIcon;
};

const makeId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const buildName = (file) => {
  const now = new Date();
  const hours = now.getHours();
  const minutes = now.getMinutes().toString().padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const formattedHours = (hours % 12) || 12;
  const day = now.getDate().toString().padStart(2, '0');
  const month = (now.getMonth() + 1).toString().padStart(2, '0');
  const year = now.getFullYear();
  const extension = file.name.includes('.') ? `.${file.name.split('.').pop().toLowerCase()}` : '';
  return `Eclipse-chat-${formattedHours}:${minutes}${ampm}-${day}-${month}-${year}${extension}`;
};

const infoItems = [
  <>Each file can be up to <strong className="font-medium text-fg">50 MB</strong>.</>,
  <>Uploaded files are deleted automatically after <strong className="font-medium text-fg">24 hours</strong>.</>,
  <>Files can only be downloaded with the <strong className="font-medium text-fg">sender&apos;s permission</strong>.</>,
];

const FileUpload = ({ isOpen, onClose, recipientEclipseId, onFilesSent }) => {
  const [files, setFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [notice, setNotice] = useState('');

  const dialogRef = useRef(null);
  const fileInputRef = useRef(null);
  const requestsRef = useRef(new Map());
  const closeTimerRef = useRef(null);

  const patchFile = useCallback((id, patch) => {
    setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  }, []);

  const abortAll = useCallback(() => {
    requestsRef.current.forEach((xhr) => xhr.abort());
    requestsRef.current.clear();
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  useEffect(() => {
    abortAll();
    setFiles([]);
    setNotice('');
    setIsDragging(false);
    setIsSending(false);
  }, [isOpen, abortAll]);

  useEffect(
    () => () => {
      abortAll();
      clearTimeout(closeTimerRef.current);
    },
    [abortAll]
  );

  const uploadFile = (item) => {
    const token = localStorage.getItem('token');
    if (!token) {
      patchFile(item.id, { status: 'error', errorMessage: 'Not authenticated' });
      return;
    }

    const formData = new FormData();
    formData.append('file', item.file);

    const xhr = new XMLHttpRequest();
    requestsRef.current.set(item.id, xhr);

    xhr.upload.addEventListener('progress', (e) => {
      if (!e.lengthComputable) return;
      const percentage = Math.round((e.loaded / e.total) * 100);
      patchFile(item.id, {
        progress: percentage,
        status: percentage === 100 ? 'processing' : 'uploading',
      });
    });

    xhr.addEventListener('load', () => {
      requestsRef.current.delete(item.id);
      if (xhr.status === 200) {
        try {
          const response = JSON.parse(xhr.responseText);
          patchFile(item.id, {
            progress: 100,
            status: 'completed',
            fileUrl: response.data.fileUrl,
            storagePath: response.data.storagePath,
            fileType: response.data.fileType,
            fileSize: response.data.fileSize,
          });
        } catch (error) {
          console.error('Invalid upload response:', error);
          patchFile(item.id, { status: 'error', errorMessage: 'Unexpected server response' });
        }
        return;
      }

      let errorMessage = 'Upload failed';
      try {
        const errorResponse = JSON.parse(xhr.responseText);
        errorMessage = errorResponse.message || errorMessage;
        console.error('Upload error:', errorResponse);
      } catch (error) {
        console.error(`Failed to parse error response ${error}`);
      }
      patchFile(item.id, { status: 'error', errorMessage });
    });

    xhr.addEventListener('error', () => {
      requestsRef.current.delete(item.id);
      console.error('Network error during upload');
      patchFile(item.id, { status: 'error', errorMessage: 'Network error' });
    });

    xhr.open('POST', `${API_BASE}/files/upload`);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.send(formData);
  };

  const handleFiles = (incoming) => {
    setNotice('');
    const items = Array.from(incoming).map((file) => ({
      id: makeId(),
      file,
      name: buildName(file),
      mime: file.type,
      size: formatFileSize(file.size),
      rawSize: file.size,
      progress: 0,
      status: 'pending',
    }));

    setFiles((prev) => [...prev, ...items]);
    items.forEach(uploadFile);
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files.length > 0) handleFiles(e.dataTransfer.files);
  };

  const handleFileSelect = (e) => {
    if (e.target.files.length > 0) handleFiles(e.target.files);
    e.target.value = '';
  };

  const removeFile = (id) => {
    const xhr = requestsRef.current.get(id);
    if (xhr) {
      xhr.abort();
      requestsRef.current.delete(id);
    }
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const completedFiles = files.filter((f) => f.status === 'completed');
  const uploadingFiles = files.filter((f) => f.status === 'uploading' || f.status === 'processing');
  const completedCount = completedFiles.length;
  const showSendButton = files.length > 0 && uploadingFiles.length === 0 && completedCount > 0;

  const handleSendFiles = async () => {
    if (uploadingFiles.length > 0) {
      setNotice('Please wait for all files to finish uploading.');
      return;
    }
    if (completedFiles.length === 0) {
      setNotice('No files were uploaded successfully.');
      return;
    }
    if (!recipientEclipseId) {
      setNotice('No recipient selected.');
      return;
    }

    setNotice('');
    setIsSending(true);

    try {
      const token = localStorage.getItem('token');
      const filesToSend = completedFiles.map((f) => ({
        fileName: f.name,
        fileSize: f.rawSize,
        fileType: f.fileType,
        fileUrl: f.fileUrl,
        storagePath: f.storagePath,
      }));

      const response = await fetch(`${API_BASE}/files/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ recipientEclipseId, files: filesToSend }),
      });

      const result = await response.json();

      if (response.ok) {
        if (onFilesSent) onFilesSent(completedFiles);
        closeTimerRef.current = setTimeout(() => {
          onClose();
          setIsSending(false);
          setFiles([]);
        }, 500);
      } else {
        setNotice(result.message || 'Failed to send files.');
        setIsSending(false);
      }
    } catch (error) {
      console.error('Send files error:', error);
      setNotice('Failed to send files. Check your connection and try again.');
      setIsSending(false);
    }
  };

  const statusLine = (item) => {
    if (item.status === 'error') {
      return (
        <span className="flex items-center gap-1.5 text-danger">
          <CircleAlert size={14} strokeWidth={1.5} aria-hidden="true" />
          {item.errorMessage || 'Upload failed'}
        </span>
      );
    }
    if (item.status === 'completed') {
      return (
        <span className="flex items-center gap-1.5 text-fg-muted">
          <Check size={14} strokeWidth={1.5} aria-hidden="true" />
          {item.size} &middot; Ready
        </span>
      );
    }
    if (item.status === 'processing') return <span>{item.size} &middot; Processing</span>;
    if (item.status === 'uploading') return <span>{item.size} &middot; {item.progress}%</span>;
    return <span>{item.size} &middot; Waiting</span>;
  };

  const hasFiles = files.length > 0;

  return (
    <dialog
      ref={dialogRef}
      onClose={() => {
        if (isOpen) onClose();
      }}
      onCancel={(e) => {
        if (isSending) e.preventDefault();
      }}
      aria-labelledby="file-upload-title"
      className="modal modal-bottom bg-scrim! sm:modal-middle"
    >
      <div className="modal-box flex max-h-[92dvh] max-w-lg flex-col overflow-hidden rounded-b-none! rounded-t-2xl! border border-line bg-elevated! p-0 text-fg shadow-dialog sm:rounded-2xl!">
        <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5">
          <h3 id="file-upload-title" className="text-title-2">
            Send files
          </h3>
          <div className="tooltip tooltip-left" data-tip="Close">
            <button
              type="button"
              className="text-danger hover:text-danger/80 hover:rotate-90 transition-transform duration-150"
              onClick={onClose}
              disabled={isSending}
              aria-label="Close"
            >
              <X size={20} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`flex w-full flex-col items-center gap-1 rounded-2xl border border-dashed px-4 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
              hasFiles ? 'py-5' : 'py-10'
            } ${
              isDragging
                ? 'border-accent bg-accent-soft'
                : 'border-control bg-surface hover:bg-hover'
            }`}
          >
            <span className="mb-1 grid size-10 place-items-center rounded-full bg-selected text-fg">
              <Upload size={20} strokeWidth={1.5} aria-hidden="true" />
            </span>
            <span className="text-label">{isDragging ? 'Drop to upload' : 'Drag and drop files here'}</span>
            <span className="text-caption text-fg-muted">or click to choose files</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleFileSelect}
            className="hidden"
            tabIndex={-1}
          />

          {!hasFiles && (
            <ul className="mt-4 space-y-2 text-caption text-fg-muted">
              {infoItems.map((item, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-[0.4rem] size-1 shrink-0 rounded-full bg-fg-subtle" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}

          {hasFiles && (
            <div className="mt-4">
              <h4 className="text-label">Files ({files.length})</h4>
              <ul className="mt-2 space-y-2">
                {files.map((item) => {
                  const Glyph = getFileIcon(item.fileType || item.mime);
                  const active = item.status === 'uploading' || item.status === 'processing';
                  return (
                    <li
                      key={item.id}
                      className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-selected text-fg-muted">
                        <Glyph size={20} strokeWidth={1.5} aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-label" title={item.name}>
                          {item.name}
                        </p>
                        <div className="mt-0.5 text-caption text-fg-muted" aria-live="polite">
                          {statusLine(item)}
                        </div>
                        <progress
                          className={`progress mt-2 h-1 w-full ${
                            item.status === 'error' ? 'progress-error' : 'progress-primary'
                          }`}
                          value={item.status === 'processing' ? undefined : item.progress}
                          max="100"
                          aria-label={`Upload progress for ${item.name}`}
                          hidden={item.status === 'pending' && !active}
                        />
                      </div>
                      <div className="tooltip tooltip-left" data-tip="Remove">
                        <button
                          type="button"
                          className="btn btn-ghost btn-square btn-sm rounded-lg"
                          onClick={() => removeFile(item.id)}
                          aria-label={`Remove ${item.name}`}
                        >
                          <X size={18} strokeWidth={1.5} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {notice && (
            <div role="alert" className="alert alert-soft mt-4 rounded-xl px-3 py-2 text-caption">
              <CircleAlert size={16} strokeWidth={1.5} className="shrink-0 text-danger" aria-hidden="true" />
              <span className="text-fg">{notice}</span>
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-line px-5 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            className="text-fg-muted hover:text-danger/80 rounded-lg sm:w-auto transition-colors"
            onClick={onClose}
            disabled={isSending}
          >
            Cancel
          </button>
          {showSendButton && (
            <button
              type="button"
              className="btn btn-primary w-full rounded-lg sm:w-auto"
              onClick={handleSendFiles}
              disabled={isSending}
              aria-busy={isSending}
            >
              {isSending ? 'Sending\u2026' : completedCount < 2 ? 'Send file' : `Send ${completedCount} files`}
              {!isSending && <Send size={16} strokeWidth={1.5} aria-hidden="true" />}
            </button>
          )}
        </div>
      </div>

      <form method="dialog" className="modal-backdrop">
        <button type="submit" disabled={isSending} aria-label="Close">
          close
        </button>
      </form>
    </dialog>
  );
};

export default FileUpload;