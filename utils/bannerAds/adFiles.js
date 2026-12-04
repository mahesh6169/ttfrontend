// Banner ad file checks for the admin ad form (feature 1017). The moment a file is picked the
// form reads its type, size, length and weight in the browser and shows each as OK or NOT OK.
// The rules and limits come from the backend (GET /admin/bannerAds/config), never from numbers
// typed here; the backend runs the same checks again after the upload
// (ttbackendflyio/services/bannerAds/fileChecks.js) - keep the two in step.

const MB = 1024 * 1024;
const TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'application/pdf': 'pdf',
};

export const formatOf = (file) =>
  TYPES[file.type] || String(file.name || '').split('.').pop().toLowerCase() || 'unknown';

const listOf = (formats) =>
  [...new Set(formats.map((f) => (f === 'jpeg' ? 'jpg' : f)))].map((f) => f.toUpperCase()).join(', ');

const typeCheck = (format, allowed) => {
  const ok = allowed.includes(String(format || '').toLowerCase());
  return { name: 'Type', ok, value: String(format || 'unknown').toUpperCase(), message: ok ? '' : `must be ${listOf(allowed)}` };
};

const weightCheck = (bytes, limitMb) => {
  const ok = bytes <= limitMb * MB;
  return { name: 'Weight', ok, value: `${(bytes / MB).toFixed(1)} MB`, message: ok ? '' : `limit is ${limitMb} MB` };
};

const shapeCheck = (width, height, shape, tolerance) => {
  const value = `${width || '?'} x ${height || '?'}`;
  if (!width || !height) return { name: 'Size', ok: false, value, message: 'could not read the size' };
  const want = shape.min.width / shape.min.height;
  if (Math.abs(width / height - want) / want > tolerance) {
    return { name: 'Size', ok: false, value, message: `wrong shape - make it ${shape.recommended.width} x ${shape.recommended.height}` };
  }
  if (width < shape.min.width || height < shape.min.height) {
    return {
      name: 'Size',
      ok: false,
      value,
      message: `too small - at least ${shape.min.width} x ${shape.min.height}, best ${shape.recommended.width} x ${shape.recommended.height}`,
    };
  }
  return { name: 'Size', ok: true, value, message: '' };
};

const lengthCheck = (duration, limitSeconds, grace) => {
  const value = duration ? `${Number(duration).toFixed(1)} seconds` : 'unknown';
  if (!duration) return { name: 'Length', ok: false, value, message: 'could not read the length' };
  const ok = duration <= limitSeconds + grace;
  return { name: 'Length', ok, value, message: ok ? '' : `must be ${limitSeconds} seconds or less` };
};

// purpose: picture | moving | flyer | tapVideo. variant: desktop | phone | box (picture, moving).
// facts: { format, bytes, width, height, duration }. config: the /admin/bannerAds/config reply.
export const checkFile = ({ purpose, variant, facts, config }) => {
  const { settings, rules, variants } = config;
  if (purpose === 'picture') {
    return [
      typeCheck(facts.format, rules.pictureFormats),
      shapeCheck(facts.width, facts.height, variants[variant], rules.shapeTolerance),
      weightCheck(facts.bytes, settings.pictureMaxMb),
    ];
  }
  if (purpose === 'moving') {
    return [
      typeCheck(facts.format, rules.movingFormats),
      lengthCheck(facts.duration, settings.secondsPerAd, rules.movingGraceSeconds),
      shapeCheck(facts.width, facts.height, variants[variant], rules.shapeTolerance),
      weightCheck(facts.bytes, settings.movingMaxMb),
    ];
  }
  if (purpose === 'flyer') {
    return [typeCheck(facts.format, rules.flyerFormats), weightCheck(facts.bytes, settings.flyerMaxMb)];
  }
  return [
    typeCheck(facts.format, rules.tapVideoFormats),
    lengthCheck(facts.duration, settings.tapVideoMaxSeconds, rules.tapVideoGraceSeconds),
    weightCheck(facts.bytes, settings.tapVideoMaxMb),
  ];
};

export const allOk = (checks) => checks.length > 0 && checks.every((c) => c.ok);

// One line saying what to supply, for under each file box.
export const requirementText = ({ purpose, variant, config }) => {
  const { settings, rules, variants } = config;
  if (purpose === 'picture') {
    const r = variants[variant].recommended;
    return `${r.width} x ${r.height} pixels, ${listOf(rules.pictureFormats)}, up to ${settings.pictureMaxMb} MB`;
  }
  if (purpose === 'moving') {
    const r = variants[variant].recommended;
    return `${r.width} x ${r.height} pixels, MP4 with no sound, ${settings.secondsPerAd} seconds or less, up to ${settings.movingMaxMb} MB`;
  }
  if (purpose === 'flyer') return `PDF or picture (${listOf(rules.flyerFormats)}), up to ${settings.flyerMaxMb} MB`;
  return `MP4, ${settings.tapVideoMaxSeconds} seconds or less, up to ${settings.tapVideoMaxMb} MB`;
};

// Reads what the browser can tell about a picked file before it is uploaded.
export const readFileFacts = (file) =>
  new Promise((resolve) => {
    const facts = { format: formatOf(file), bytes: file.size };
    const url = URL.createObjectURL(file);
    const done = (extra = {}) => {
      URL.revokeObjectURL(url);
      resolve({ ...facts, ...extra });
    };
    if (file.type.startsWith('image/')) {
      const img = new window.Image();
      img.onload = () => done({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => done();
      img.src = url;
    } else if (file.type.startsWith('video/')) {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => done({ width: video.videoWidth, height: video.videoHeight, duration: video.duration });
      video.onerror = () => done();
      video.src = url;
    } else {
      done();
    }
  });

// The order states are listed in everywhere.
export const STATE_ORDER = ['NSW', 'VIC', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT'];

// "1 Nov 2026" from "2026-11-01" (no clock involved, so no off-by-one-day surprises).
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const niceDay = (day) => {
  const [y, m, d] = String(day || '').split('-').map(Number);
  return y && m && d ? `${d} ${MONTHS[m - 1]} ${y}` : '';
};

export const TAP_LABELS = {
  none: 'Nothing',
  link: 'Open a link',
  file: 'Open a menu or flyer',
  video: 'Play a video',
  call: 'Call a number',
  whatsapp: 'Open WhatsApp',
};

export const LABEL_STYLES = {
  running: 'bg-green-100 text-green-800',
  upcoming: 'bg-blue-100 text-blue-800',
  paused: 'bg-amber-100 text-amber-800',
  ended: 'bg-slate-200 text-slate-700',
};
export const LABEL_WORDS = { running: 'Running', upcoming: 'Upcoming', paused: 'Paused', ended: 'Ended' };
