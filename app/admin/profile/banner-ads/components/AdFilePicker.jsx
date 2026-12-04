'use client';

// One file box on the ad form (feature 1017). Picking a file reads it in the browser and shows
// each check as OK or NOT OK straight away; only a file that passes is uploaded, and the server
// checks it again. A NOT OK file stays on show (with the reasons) until it is replaced, and the
// form cannot be saved while it is there.
//
// value: null, or { asset, checks, problem? }
//   asset   - the uploaded file's facts (what the ad saves)
//   checks  - the OK / NOT OK lines
//   problem - true when the file was refused (no asset)
import { useEffect, useRef, useState } from 'react';
import axios from '@/utils/axiosConfig';
import { FaCheckCircle, FaTimesCircle, FaUpload, FaTrash } from 'react-icons/fa';
import { checkFile, allOk, readFileFacts, requirementText } from '@/utils/bannerAds/adFiles';

const ACCEPT = {
  picture: 'image/jpeg,image/png,image/webp',
  moving: 'video/mp4',
  flyer: 'application/pdf,image/jpeg,image/png,image/webp',
  tapVideo: 'video/mp4',
};

// The banner drawn at the size visitors will see it.
export function ShapePreview({ shape, pictureUrl, videoUrl, label }) {
  if (!pictureUrl && !videoUrl) return null;
  const { width, height } = shape.show;
  return (
    <div className="mt-3">
      <p className="mb-1 text-xs font-medium text-slate-500">
        Preview - {label}, as visitors see it ({width} x {height})
      </p>
      <div
        data-testid={`preview-${shape.id}`}
        className="overflow-hidden rounded border border-slate-300 bg-slate-100"
        style={{ width, height }}
      >
        {videoUrl ? (
          <video src={videoUrl} poster={pictureUrl || undefined} autoPlay muted loop playsInline className="h-full w-full object-cover" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pictureUrl} alt="" className="h-full w-full object-cover" />
        )}
      </div>
    </div>
  );
}

export default function AdFilePicker({ id, title, purpose, variant, config, value, onChange, onBusy }) {
  const input = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [fileName, setFileName] = useState('');

  useEffect(() => {
    onBusy?.(id, uploading);
  }, [id, uploading, onBusy]);

  // A file uploaded on this form and then swapped is removed again; the server keeps any file a
  // saved ad still uses.
  const discard = (asset) => {
    if (!asset?.publicId) return;
    axios.post('/admin/bannerAds/delete-asset', { publicId: asset.publicId, resourceType: asset.resourceType }).catch(() => {});
  };

  const pick = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setFileName(file.name);
    const previous = value?.asset;

    const facts = await readFileFacts(file);
    const checks = checkFile({ purpose, variant, facts, config });
    if (!allOk(checks)) {
      discard(previous);
      onChange({ asset: null, checks, problem: true });
      return;
    }

    setUploading(true);
    onChange({ asset: null, checks, uploading: true });
    try {
      const form = new FormData();
      form.append('purpose', purpose);
      if (variant) form.append('variant', variant);
      form.append('file', file);
      const res = await axios.post('/admin/bannerAds/upload', form, { timeout: 10 * 60 * 1000 });
      discard(previous);
      onChange({ asset: res.data.asset, checks: res.data.checks });
    } catch (error) {
      const data = error.response?.data;
      discard(previous);
      onChange({
        asset: null,
        problem: true,
        checks: data?.checks || [
          { name: 'Upload', ok: false, value: 'failed', message: data?.message || 'could not be uploaded - check your connection and pick the file again' },
        ],
      });
    } finally {
      setUploading(false);
    }
  };

  const remove = () => {
    discard(value?.asset);
    setFileName('');
    onChange(null);
  };

  const asset = value?.asset;
  const name = fileName || asset?.originalFilename || (asset ? 'Saved file' : '');

  return (
    <div className="rounded-md border border-slate-200 bg-white p-3" data-testid={`file-${id}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">{title}</p>
          <p className="text-xs text-slate-500">{requirementText({ purpose, variant, config })}</p>
        </div>
        <div className="flex flex-shrink-0 gap-2">
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <FaUpload /> {value ? 'Replace file' : 'Choose file'}
          </button>
          {value && !uploading && (
            <button
              type="button"
              onClick={remove}
              aria-label={`Remove ${title}`}
              className="inline-flex items-center rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
            >
              <FaTrash />
            </button>
          )}
        </div>
        <input ref={input} type="file" accept={ACCEPT[purpose]} onChange={pick} className="hidden" aria-label={title} />
      </div>

      {value && (
        <div className="mt-3 rounded bg-slate-50 p-3 text-sm">
          <p className="font-medium text-slate-800 break-all">{name}</p>
          <ul className="mt-1 space-y-0.5">
            {(value.checks || []).map((check) => (
              <li key={check.name} className="flex items-center gap-2">
                {check.ok ? <FaCheckCircle className="text-green-600" /> : <FaTimesCircle className="text-red-600" />}
                <span className="w-16 text-slate-500">{check.name}:</span>
                <span className="text-slate-800">{check.value}</span>
                <span className={`font-semibold ${check.ok ? 'text-green-700' : 'text-red-700'}`}>
                  {check.ok ? 'OK' : `NOT OK - ${check.message}`}
                </span>
              </li>
            ))}
          </ul>
          {uploading && <p className="mt-2 text-slate-600">Uploading... keep this page open.</p>}
          {value.problem && (
            <p className="mt-2 font-medium text-red-700">This file cannot be used. Replace it to save the ad.</p>
          )}
        </div>
      )}
    </div>
  );
}
