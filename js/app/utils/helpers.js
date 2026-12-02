/**
 * UtsavPass Utilities - Helpers, Formatting, UPI URI Builder, CSV Export, Cryptographic IDs
 */
window.UtsavHelpers = (function () {
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatCurrency(amount) {
    const num = Number(amount || 0);
    return '₹' + num.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function formatDateTime(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }

  function calculateAge(dobStr, refDateStr) {
    if (!dobStr) return null;
    const dob = new Date(dobStr);
    const ref = refDateStr ? new Date(refDateStr) : new Date();
    if (isNaN(dob.getTime()) || isNaN(ref.getTime())) return null;
    if (dob > ref) return -1;
    let age = ref.getFullYear() - dob.getFullYear();
    const m = ref.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && ref.getDate() < dob.getDate())) {
      age--;
    }
    return age;
  }

  function validateOptionalPhone(phoneStr) {
    const trimmed = (phoneStr || '').trim();
    if (!trimmed) return { valid: true, normalized: '' };
    if (!/^[+\d\s\-()]{7,20}$/.test(trimmed)) {
      return { valid: false, error: 'Mobile number contains invalid characters.' };
    }
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) {
      return { valid: false, error: 'Mobile number must contain 10 to 15 digits when provided.' };
    }
    return { valid: true, normalized: trimmed };
  }

  function validateUpiId(upiStr) {
    const trimmed = (upiStr || '').trim();
    if (!trimmed) {
      return { valid: false, normalized: '', error: 'Committee UPI ID is required.' };
    }
    if (!/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9]{2,64}$/.test(trimmed)) {
      return { valid: false, normalized: trimmed, error: 'Invalid UPI ID format (example: committee@okaxis).' };
    }
    return { valid: true, normalized: trimmed };
  }

  function validatePayeeName(nameStr) {
    const trimmed = (nameStr || '').trim();
    if (trimmed.length < 2 || trimmed.length > 120) {
      return { valid: false, normalized: trimmed, error: 'Payee Display Name must be between 2 and 120 characters.' };
    }
    return { valid: true, normalized: trimmed };
  }

  /**
   * Builds a strictly validated UPI deep-link URI from festival settings.
   * Never uses a hardcoded fallback UPI ID.
   */
  function buildUpiPaymentUri({ upiId, payeeName, amount, note }) {
    const upiCheck = validateUpiId(upiId);
    if (!upiCheck.valid) {
      return { ok: false, uri: '', error: upiCheck.error };
    }
    const payeeCheck = validatePayeeName(payeeName);
    if (!payeeCheck.valid) {
      return { ok: false, uri: '', error: payeeCheck.error };
    }
    const numAmt = Number(amount || 0);
    if (!isFinite(numAmt) || numAmt <= 0) {
      return { ok: false, uri: '', error: 'UPI payment amount must be greater than ₹0.' };
    }
    const txNote = (note || 'UtsavPass Registration Fee').trim().slice(0, 80);
    const uri =
      `upi://pay?pa=${encodeURIComponent(upiCheck.normalized)}` +
      `&pn=${encodeURIComponent(payeeCheck.normalized)}` +
      `&am=${numAmt.toFixed(2)}` +
      `&cu=INR` +
      `&tn=${encodeURIComponent(txNote)}`;

    return {
      ok: true,
      uri,
      upiId: upiCheck.normalized,
      payeeName: payeeCheck.normalized,
      amount: Number(numAmt.toFixed(2)),
      note: txNote
    };
  }

  function cryptoRandomBytes(len) {
    const arr = new Uint8Array(len);
    if (typeof window !== 'undefined' && window.crypto && typeof window.crypto.getRandomValues === 'function') {
      window.crypto.getRandomValues(arr);
    } else if (typeof global !== 'undefined' && global.crypto && typeof global.crypto.getRandomValues === 'function') {
      global.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return arr;
  }

  function generateId(prefix = 'id') {
    const bytes = cryptoRandomBytes(6);
    const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return `${prefix}_${Date.now().toString(36)}_${hex}`;
  }

  function generateTokenCode(prefix = 'OP') {
    const bytes = cryptoRandomBytes(16);
    const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return `${prefix}_${hex}`;
  }

  function debounce(fn, delay = 200) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  function exportToCsv(filename, headers, rows) {
    const escapeCell = (val) => {
      const s = val === null || val === undefined ? '' : String(val);
      if (/[",\n\r]/.test(s)) {
        return '"' + s.replace(/"/g, '""') + '"';
      }
      return s;
    };
    const lines = [headers.map(escapeCell).join(',')];
    rows.forEach(r => {
      lines.push(r.map(escapeCell).join(','));
    });
    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return Promise.resolve();
  }

  function sortItems(items, key, dir = 'asc') {
    const mult = dir === 'desc' ? -1 : 1;
    return [...items].sort((a, b) => {
      const va = a[key];
      const vb = b[key];
      if (va === vb) return 0;
      if (va === null || va === undefined) return 1;
      if (vb === null || vb === undefined) return -1;
      if (typeof va === 'number' && typeof vb === 'number') {
        return (va - vb) * mult;
      }
      return String(va).localeCompare(String(vb), undefined, { numeric: true }) * mult;
    });
  }

  return {
    escapeHtml,
    formatCurrency,
    formatDate,
    formatDateTime,
    calculateAge,
    validateOptionalPhone,
    validateUpiId,
    validatePayeeName,
    buildUpiPaymentUri,
    generateId,
    generateTokenCode,
    debounce,
    exportToCsv,
    copyToClipboard,
    sortItems
  };
})();
