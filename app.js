/* ============================================
   SMART ATTENDANCE GENERATOR — APP LOGIC
   ============================================ */

(function () {
  'use strict';

  // ========== STATE ==========
  let students = [];
  let searchTerm = '';

  // ========== DOM REFS ==========
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const DOM = {
    // Theme
    themeToggle: $('#theme-toggle'),
    themeIcon: $('#theme-icon'),

    // Tabs
    tabUpload: $('#tab-upload'),
    tabPaste: $('#tab-paste'),
    tabContentUpload: $('#tab-content-upload'),
    tabContentPaste: $('#tab-content-paste'),

    // Upload
    dropZone: $('#drop-zone'),
    fileInput: $('#file-input'),
    fileInfo: $('#file-info'),
    fileName: $('#file-name'),
    fileRemove: $('#file-remove'),

    // Text input
    textInput: $('#text-input'),

    // Load
    btnLoad: $('#btn-load'),

    // Table section
    tableSection: $('#table-section'),
    studentCountBadge: $('#student-count-badge'),
    searchInput: $('#search-input'),
    searchClear: $('#search-clear'),
    tableBody: $('#table-body'),
    mobileCards: $('#mobile-cards'),

    // Counters
    countPresent: $('#count-present'),
    countAbsent: $('#count-absent'),
    countOd: $('#count-od'),

    // Actions
    btnMarkAllPresent: $('#btn-mark-all-present'),
    btnMarkAllAbsent: $('#btn-mark-all-absent'),
    btnClearAll: $('#btn-clear-all'),
    btnGenerate: $('#btn-generate'),
    btnReset: $('#btn-reset'),

    // Report config
    reportDate: $('#report-date'),
    reportHour: $('#report-hour'),
    odHint: $('#od-hint'),

    // Report
    reportSection: $('#report-section'),
    reportOutput: $('#report-output'),
    btnCopy: $('#btn-copy'),
    btnDownloadTxt: $('#btn-download-txt'),
    btnDownloadCsv: $('#btn-download-csv'),

    // Toast
    toastContainer: $('#toast-container'),

    // Header Actions
    btnShareApp: $('#btn-share-app'),

    // Mobile Nav
    navGenerate: $('#nav-generate'),
    navClear: $('#nav-clear'),
    navCopy: $('#nav-copy'),
  };

  // ========== THEME ==========
  function initTheme() {
    const saved = localStorage.getItem('sa-theme') || 'light';
    document.documentElement.setAttribute('data-theme', saved);
    DOM.themeIcon.textContent = saved === 'dark' ? 'Light Mode' : 'Dark Mode';
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('sa-theme', next);
    DOM.themeIcon.textContent = next === 'dark' ? 'Light Mode' : 'Dark Mode';
    DOM.themeIcon.style.transform = 'rotate(360deg)';
    setTimeout(() => DOM.themeIcon.style.transform = '', 400);
  }

  // ========== TOAST ==========
  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    DOM.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('toast-out');
      setTimeout(() => toast.remove(), 300);
    }, 2500);
  }

  // ========== TABS ==========
  function switchTab(tab) {
    DOM.tabUpload.classList.toggle('active', tab === 'upload');
    DOM.tabPaste.classList.toggle('active', tab === 'paste');
    DOM.tabContentUpload.classList.toggle('active', tab === 'upload');
    DOM.tabContentPaste.classList.toggle('active', tab === 'paste');
  }

  // ========== DRAG & DROP ==========
  function initDropZone() {
    const dz = DOM.dropZone;

    dz.addEventListener('click', () => DOM.fileInput.click());

    dz.addEventListener('dragover', (e) => {
      e.preventDefault();
      dz.classList.add('drag-over');
    });

    dz.addEventListener('dragleave', () => {
      dz.classList.remove('drag-over');
    });

    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('drag-over');
      if (e.dataTransfer.files.length > 0) {
        handleFile(e.dataTransfer.files[0]);
      }
    });

    DOM.fileInput.addEventListener('change', (e) => {
      if (e.target.files.length > 0) {
        handleFile(e.target.files[0]);
      }
    });

    DOM.fileRemove.addEventListener('click', () => {
      DOM.fileInput.value = '';
      DOM.fileInfo.classList.add('hidden');
      DOM.dropZone.style.display = '';
    });
  }

  function handleFile(file) {
    DOM.fileName.textContent = file.name;
    DOM.fileInfo.classList.remove('hidden');

    const reader = new FileReader();
    reader.onload = (e) => {
      DOM.textInput.value = e.target.result;
      switchTab('paste'); // auto-switch to show text
    };
    reader.readAsText(file);
  }

  // ========== PARSE STUDENTS ==========
  function parseStudents(raw) {
    const lines = raw.trim().split('\n').filter((l) => l.trim() !== '');
    const parsed = [];

    for (const line of lines) {
      const trimmed = line.trim();

      // Try splitting by tab, comma, or 2+ spaces first
      let parts = trimmed.split(/[\t,]+|\s{2,}/);

      // Fallback: split on first space
      if (parts.length < 2) {
        const firstSpace = trimmed.indexOf(' ');
        if (firstSpace > 0) {
          parts = [trimmed.substring(0, firstSpace), trimmed.substring(firstSpace + 1)];
        }
      }

      if (parts.length >= 2) {
        const regNo = parts[0].trim().toUpperCase();
        const name = parts.slice(1).join(' ').trim().toUpperCase();
        if (regNo && name) {
          parsed.push({
            id: regNo,
            regNo,
            name,
            status: 'present',
            odTiming: '',   // per-student OD timing
          });
        }
      }
      // Skip lines that can't be parsed into regNo + name
    }

    return parsed;
  }

  // ========== LOAD STUDENTS ==========
  function loadStudents() {
    const raw = DOM.textInput.value;
    if (!raw.trim()) {
      showToast('Please enter or upload student data first', 'error');
      return;
    }

    students = parseStudents(raw);

    if (students.length === 0) {
      showToast('No students could be parsed. Check your input format.', 'error');
      return;
    }

    showToast(`Successfully loaded ${students.length} students`, 'success');
    DOM.tableSection.classList.remove('hidden');
    DOM.reportSection.classList.add('hidden');
    saveSession();
    renderAll();

    // Scroll to table
    setTimeout(() => {
      DOM.tableSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 200);
  }

  // ========== RENDER ==========
  function renderAll() {
    renderTable();
    renderMobileCards();
    updateCounters();
    updateOdHint();
    DOM.studentCountBadge.textContent = `${students.length} Student${students.length !== 1 ? 's' : ''}`;
  }

  function updateOdHint() {
    const hasOd = students.some((s) => s.status === 'od');
    DOM.odHint.style.display = hasOd ? '' : 'none';
  }

  function getFilteredStudents() {
    if (!searchTerm) return students;
    const term = searchTerm.toLowerCase();
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(term) ||
        s.regNo.toLowerCase().includes(term)
    );
  }

  function renderTable() {
    const filtered = getFilteredStudents();
    DOM.tableBody.innerHTML = '';

    filtered.forEach((student, index) => {
      const tr = document.createElement('tr');
      tr.className = `row-${student.status}`;
      tr.dataset.id = student.id;

      const odTimingRow = student.status === 'od'
        ? `<div class="od-timing-row">
             <span class="od-timing-label">Timing:</span>
             <input class="od-timing-input" type="text"
               data-id="${student.id}" data-field="odTiming"
               placeholder="e.g. Full day, 1st to 3rd hour"
               value="${escapeHtml(student.odTiming || '')}" />
           </div>`
        : '';

      tr.innerHTML = `
        <td>${index + 1}</td>
        <td class="td-reg">${escapeHtml(student.regNo)}</td>
        <td class="td-name">${escapeHtml(student.name)}</td>
        <td class="td-status-cell">
          <div class="status-group">
            <button class="status-btn status-present ${student.status === 'present' ? 'active' : ''}"
                    data-id="${student.id}" data-status="present">Present</button>
            <button class="status-btn status-absent ${student.status === 'absent' ? 'active' : ''}"
                    data-id="${student.id}" data-status="absent">Absent</button>
            <button class="status-btn status-od ${student.status === 'od' ? 'active' : ''}"
                    data-id="${student.id}" data-status="od">OD</button>
          </div>
          ${odTimingRow}
        </td>
      `;
      DOM.tableBody.appendChild(tr);
    });
  }

  function renderMobileCards() {
    const filtered = getFilteredStudents();
    DOM.mobileCards.innerHTML = '';

    filtered.forEach((student, index) => {
      const card = document.createElement('div');
      card.className = `mobile-card row-${student.status}`;
      card.dataset.id = student.id;

      const odTimingRow = student.status === 'od'
        ? `<div class="mobile-od-timing-row">
             <span class="od-timing-label">Timing:</span>
             <input class="od-timing-input" type="text"
               data-id="${student.id}" data-field="odTiming"
               placeholder="e.g. Full day, 1st to 3rd hour"
               value="${escapeHtml(student.odTiming || '')}" />
           </div>`
        : '';

      card.innerHTML = `
        <div class="mobile-card-top">
          <span class="mobile-card-reg">${escapeHtml(student.regNo)}</span>
          <span class="mobile-card-sno">#${index + 1}</span>
        </div>
        <div class="mobile-card-name">${escapeHtml(student.name)}</div>
        <div class="mobile-card-actions">
          <button class="status-btn status-present ${student.status === 'present' ? 'active' : ''}"
                  data-id="${student.id}" data-status="present">Present</button>
          <button class="status-btn status-absent ${student.status === 'absent' ? 'active' : ''}"
                  data-id="${student.id}" data-status="absent">Absent</button>
          <button class="status-btn status-od ${student.status === 'od' ? 'active' : ''}"
                  data-id="${student.id}" data-status="od">OD</button>
        </div>
        ${odTimingRow}
      `;
      DOM.mobileCards.appendChild(card);
    });
  }

  function updateCounters() {
    const present = students.filter((s) => s.status === 'present').length;
    const absent = students.filter((s) => s.status === 'absent').length;
    const od = students.filter((s) => s.status === 'od').length;

    animateCounter(DOM.countPresent, present);
    animateCounter(DOM.countAbsent, absent);
    animateCounter(DOM.countOd, od);
  }

  function animateCounter(el, target) {
    const current = parseInt(el.textContent) || 0;
    if (current === target) return;
    el.textContent = target;
    el.style.transform = 'scale(1.3)';
    el.style.transition = 'transform 0.2s ease';
    setTimeout(() => {
      el.style.transform = 'scale(1)';
    }, 200);
  }

  // ========== STATUS CHANGE ==========
  function setStatus(id, status) {
    const student = students.find((s) => s.id === id);
    if (student) {
      student.status = status;
      // Clear OD timing when switching away from OD
      if (status !== 'od') student.odTiming = '';
      renderAll();
      saveSession();
    }
  }

  function setOdTiming(id, timing) {
    const student = students.find((s) => s.id === id);
    if (student) {
      student.odTiming = timing;
      saveSession();
    }
  }

  function markAll(status) {
    students.forEach((s) => {
      s.status = status;
      if (status !== 'od') s.odTiming = '';
    });
    renderAll();
    saveSession();
    const label = status === 'present' ? 'Present' : status === 'absent' ? 'Absent' : 'On-Duty';
    showToast(`All students marked as ${label}`);
  }

  function clearAll() {
    students.forEach((s) => { s.status = 'present'; s.odTiming = ''; });
    renderAll();
    saveSession();
    showToast('All statuses have been cleared');
  }

  // ========== REPORT ==========
  function formatDateDD_MM_YYYY(dateInput) {
    const d = dateInput ? new Date(dateInput + 'T00:00:00') : new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}.${mm}.${yyyy}`;
  }

  function generateReport() {
    if (students.length === 0) {
      showToast('No students loaded', 'error');
      return;
    }

    const absent = students.filter((s) => s.status === 'absent');
    const od = students.filter((s) => s.status === 'od');

    // Validate config
    const dateStr = formatDateDD_MM_YYYY(DOM.reportDate.value);
    const hour = DOM.reportHour.value.trim();

    if (!hour) {
      showToast('Please enter the Hour / Period', 'error');
      DOM.reportHour.focus();
      return;
    }

    // Validate all OD students have a timing
    const odMissingTiming = od.filter((s) => !s.odTiming.trim());
    if (od.length > 0 && odMissingTiming.length > 0) {
      const names = odMissingTiming.map((s) => s.regNo).join(', ');
      showToast(`Set OD timing for: ${names}`, 'error');
      return;
    }

    // Build report — strict format
    let report = '';

    // Absentees section (always shown)
    report += `Absentees [${dateStr}] / ${hour} :\n`;
    report += `\n`;
    if (absent.length === 0) {
      report += `No absentees today\n`;
    } else {
      absent.forEach((s, i) => {
        report += `${i + 1}. ${s.regNo} (${s.name})\n`;
      });
    }

    // OD section — only if OD students exist, grouped by timing
    if (od.length > 0) {
      report += `\n`;
      report += `On-duty [${dateStr}] :\n`;

      // Group by odTiming, preserving insertion order
      const groups = [];
      const groupMap = new Map();
      od.forEach((s) => {
        const key = s.odTiming.trim();
        if (!groupMap.has(key)) {
          groupMap.set(key, []);
          groups.push(key);
        }
        groupMap.get(key).push(s);
      });

      groups.forEach((timing) => {
        const members = groupMap.get(timing);
        report += `\n`;
        report += `*OD Timing : ${timing}*\n`;
        report += `\n`;
        members.forEach((s, i) => {
          report += `${i + 1}. ${s.regNo} (${s.name})\n`;
        });
      });
    }

    // Trim trailing newline for cleanness
    report = report.replace(/\n+$/, '\n');

    DOM.reportOutput.textContent = report;
    DOM.reportSection.classList.remove('hidden');

    setTimeout(() => {
      DOM.reportSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 200);

    // Provide visual feedback for generation
    DOM.btnGenerate.classList.add('btn-success');
    setTimeout(() => DOM.btnGenerate.classList.remove('btn-success'), 1000);

    showToast('Report generated successfully');
  }

  // ========== COPY & DOWNLOAD ==========
  function copyToClipboard(text, successMsg) {
    navigator.clipboard.writeText(text).then(() => {
      showToast(successMsg || 'Copied to clipboard');
    }).catch(() => {
      // Fallback
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        showToast(successMsg || 'Copied to clipboard');
      } catch (err) {
        showToast('Failed to copy link', 'error');
      }
    });
  }

  function copyReport() {
    copyToClipboard(DOM.reportOutput.textContent, 'Report copied to clipboard');
  }

  function downloadTxt() {
    const text = DOM.reportOutput.textContent;
    downloadFile(text, 'attendance_report.txt', 'text/plain');
    showToast('Report downloaded successfully');
  }

  function downloadCsv() {
    let csv = 'S.No,Reg No,Name,Status\n';
    students.forEach((s, i) => {
      csv += `${i + 1},${s.regNo},${s.name},${s.status.toUpperCase()}\n`;
    });
    downloadFile(csv, 'attendance_data.csv', 'text/csv');
    showToast('Data exported successfully');
  }

  function downloadFile(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // ========== RESET ==========
  function resetAll() {
    if (!confirm('Are you sure you want to clear all application data?')) return;
    students = [];
    searchTerm = '';
    DOM.textInput.value = '';
    DOM.fileInput.value = '';
    DOM.fileInfo.classList.add('hidden');
    DOM.tableSection.classList.add('hidden');
    DOM.reportSection.classList.add('hidden');
    DOM.searchInput.value = '';
    DOM.searchClear.classList.add('hidden');
    DOM.reportHour.value = '';
    DOM.reportDate.valueAsDate = new Date();
    localStorage.removeItem('sa-session');
    switchTab('upload');
    showToast('All data has been cleared');
  }

  // ========== LOCAL STORAGE ==========
  function saveSession() {
    const session = {
      students,
      rawText: DOM.textInput.value,
    };
    localStorage.setItem('sa-session', JSON.stringify(session));
  }

  function restoreSession() {
    try {
      const saved = localStorage.getItem('sa-session');
      if (!saved) return;
      const session = JSON.parse(saved);
      if (session.students && session.students.length > 0) {
        students = session.students;
        DOM.textInput.value = session.rawText || '';
        DOM.tableSection.classList.remove('hidden');
        renderAll();
        showToast('Previous session restored', 'info');
      }
    } catch (e) {
      // ignore
    }
  }

  // ========== SEARCH ==========
  function handleSearch(e) {
    searchTerm = e.target.value;
    DOM.searchClear.classList.toggle('hidden', !searchTerm);
    renderAll();
  }

  function clearSearch() {
    searchTerm = '';
    DOM.searchInput.value = '';
    DOM.searchClear.classList.add('hidden');
    renderAll();
  }

  // ========== UTILITIES ==========
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ========== EVENT DELEGATION ==========
  function initEventDelegation() {
    // Status buttons (table & mobile cards)
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.status-btn');
      if (btn) {
        const id = btn.dataset.id;
        const status = btn.dataset.status;
        setStatus(id, status);
      }
    });

    // OD timing inputs — use 'input' for live update without re-render
    document.addEventListener('input', (e) => {
      const input = e.target.closest('.od-timing-input');
      if (input && input.dataset.field === 'odTiming') {
        setOdTiming(input.dataset.id, input.value);
      }
    });
  }

  // ========== INIT ==========
  function init() {
    initTheme();
    initDropZone();
    initEventDelegation();

    // Set default date to today
    DOM.reportDate.valueAsDate = new Date();

    // Theme
    DOM.themeToggle.addEventListener('click', toggleTheme);

    // Tabs
    DOM.tabUpload.addEventListener('click', () => switchTab('upload'));
    DOM.tabPaste.addEventListener('click', () => switchTab('paste'));

    // Load
    DOM.btnLoad.addEventListener('click', loadStudents);

    // Quick actions
    DOM.btnMarkAllPresent.addEventListener('click', () => markAll('present'));
    DOM.btnMarkAllAbsent.addEventListener('click', () => markAll('absent'));
    DOM.btnClearAll.addEventListener('click', clearAll);

    // Generate / Reset
    DOM.btnGenerate.addEventListener('click', generateReport);
    DOM.btnReset.addEventListener('click', resetAll);

    // Search
    DOM.searchInput.addEventListener('input', handleSearch);
    DOM.searchClear.addEventListener('click', clearSearch);

    // Report actions
    DOM.btnCopy.addEventListener('click', copyReport);
    DOM.btnDownloadTxt.addEventListener('click', downloadTxt);
    DOM.btnDownloadCsv.addEventListener('click', downloadCsv);

    // Share App
    DOM.btnShareApp.addEventListener('click', () => {
      if (navigator.share) {
        navigator.share({
          title: 'Smart Attendance Generator',
          text: 'Check out this professional attendance management tool!',
          url: window.location.href,
        }).catch(() => {
          copyToClipboard(window.location.href, 'Link copied to clipboard');
        });
      } else {
        copyToClipboard(window.location.href, 'Link copied to clipboard');
      }
    });

    // Mobile Nav
    DOM.navGenerate.addEventListener('click', () => {
      if (DOM.tableSection.classList.contains('hidden')) {
        showToast('Load students first', 'info');
      } else {
        generateReport();
      }
    });
    DOM.navClear.addEventListener('click', resetAll);
    DOM.navCopy.addEventListener('click', () => {
      if (DOM.reportSection.classList.contains('hidden')) {
        showToast('Generate report first', 'info');
      } else {
        copyReport();
      }
    });

    // Restore session
    restoreSession();
  }

  // Boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
