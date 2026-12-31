/**
 * Interactive Date Picker Component
 * Provides a clean, responsive calendar dropdown for date selection in DD/MM/YYYY format.
 * Works seamlessly across all screens and device sizes.
 */

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const WEEKDAY_NAMES = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/**
 * Parse string into a valid Date object. Supports DD/MM/YYYY and YYYY-MM-DD.
 */
export function parseDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return new Date();
  
  const trimmed = dateStr.trim();
  
  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = trimmed.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10) - 1;
    const year = parseInt(dmyMatch[3], 10);
    const d = new Date(year, month, day);
    if (!isNaN(d.getTime())) return d;
  }

  // YYYY-MM-DD
  const ymdMatch = trimmed.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (ymdMatch) {
    const year = parseInt(ymdMatch[1], 10);
    const month = parseInt(ymdMatch[2], 10) - 1;
    const day = parseInt(ymdMatch[3], 10);
    const d = new Date(year, month, day);
    if (!isNaN(d.getTime())) return d;
  }

  const fallback = new Date(dateStr);
  return isNaN(fallback.getTime()) ? new Date() : fallback;
}

/**
 * Format a Date object as DD/MM/YYYY
 */
export function formatDate(date) {
  if (!date || isNaN(date.getTime())) return '';
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Format as short display (e.g. 25 Aug 2026)
 */
export function formatShortDate(date) {
  if (!date || isNaN(date.getTime())) return '';
  const day = date.getDate();
  const month = MONTH_NAMES[date.getMonth()].slice(0, 3);
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

/**
 * Initialize Date Picker
 */
export function initDatePicker(options = {}) {
  const {
    inputId = 'filter-date',
    buttonId = 'btn-calendar',
    wrapId = null,
    initialDate = null,
    onChange = null
  } = options;

  const inputEl = document.getElementById(inputId);
  const buttonEl = document.getElementById(buttonId);

  if (!inputEl) {
    console.warn(`[DatePicker] Input element #${inputId} not found.`);
    return null;
  }

  const container = inputEl.closest('.filter-input-wrap') || inputEl.parentElement;
  if (!container) return null;

  // Make sure container has position relative
  container.style.position = 'relative';

  // State
  let selectedDate = parseDate(initialDate || inputEl.value);
  let viewYear = selectedDate.getFullYear();
  let viewMonth = selectedDate.getMonth();
  let isOpen = false;

  // Update input initial value if needed
  if (!inputEl.value) {
    inputEl.value = formatDate(selectedDate);
  }

  // Create or get popup element
  let popupEl = container.querySelector('.datepicker-popup');
  if (!popupEl) {
    popupEl = document.createElement('div');
    popupEl.className = 'datepicker-popup';
    popupEl.setAttribute('role', 'dialog');
    popupEl.setAttribute('aria-label', 'Calendar Date Picker');
    popupEl.setAttribute('aria-hidden', 'true');
    container.appendChild(popupEl);
  }

  /**
   * Render the calendar UI
   */
  function renderCalendar() {
    const today = new Date();
    const isTodayInView = (today.getFullYear() === viewYear && today.getMonth() === viewMonth);

    // Month & Year selector options
    const monthOptions = MONTH_NAMES.map((name, idx) => 
      `<option value="${idx}" ${idx === viewMonth ? 'selected' : ''}>${name}</option>`
    ).join('');

    const startYear = Math.min(viewYear - 5, today.getFullYear() - 5);
    const endYear = Math.max(viewYear + 5, today.getFullYear() + 5);
    let yearOptions = '';
    for (let y = startYear; y <= endYear; y++) {
      yearOptions += `<option value="${y}" ${y === viewYear ? 'selected' : ''}>${y}</option>`;
    }

    // Days computation
    const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay(); // 0 is Sunday
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    let daysHtml = '';

    // Trailing days of previous month
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const prevM = viewMonth === 0 ? 11 : viewMonth - 1;
      const prevY = viewMonth === 0 ? viewYear - 1 : viewYear;
      daysHtml += `
        <button type="button" class="dp-day dp-other-month" data-day="${d}" data-month="${prevM}" data-year="${prevY}">
          ${d}
        </button>
      `;
    }

    // Days of current month
    for (let day = 1; day <= daysInMonth; day++) {
      const isSelected = (
        selectedDate.getFullYear() === viewYear &&
        selectedDate.getMonth() === viewMonth &&
        selectedDate.getDate() === day
      );
      const isToday = isTodayInView && today.getDate() === day;

      const classes = ['dp-day', 'dp-current-month'];
      if (isSelected) classes.push('dp-selected');
      if (isToday) classes.push('dp-today');

      daysHtml += `
        <button type="button" class="${classes.join(' ')}" data-day="${day}" data-month="${viewMonth}" data-year="${viewYear}">
          ${day}
        </button>
      `;
    }

    // Leading days of next month (fill to grid of 35 or 42 cells)
    const totalRendered = firstDayIndex + daysInMonth;
    const nextDaysNeeded = (totalRendered <= 35) ? (35 - totalRendered) : (42 - totalRendered);
    for (let d = 1; d <= nextDaysNeeded; d++) {
      const nextM = viewMonth === 11 ? 0 : viewMonth + 1;
      const nextY = viewMonth === 11 ? viewYear + 1 : viewYear;
      daysHtml += `
        <button type="button" class="dp-day dp-other-month" data-day="${d}" data-month="${nextM}" data-year="${nextY}">
          ${d}
        </button>
      `;
    }

    popupEl.innerHTML = `
      <div class="dp-header">
        <button type="button" class="dp-nav-btn dp-btn-prev" title="Previous Month" aria-label="Previous Month">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <polyline points="15 18 9 12 15 6"></polyline>
          </svg>
        </button>
        <div class="dp-title-selects">
          <select class="dp-select dp-select-month" aria-label="Select Month">
            ${monthOptions}
          </select>
          <select class="dp-select dp-select-year" aria-label="Select Year">
            ${yearOptions}
          </select>
        </div>
        <button type="button" class="dp-nav-btn dp-btn-next" title="Next Month" aria-label="Next Month">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </button>
      </div>

      <div class="dp-weekdays">
        ${WEEKDAY_NAMES.map(w => `<span class="dp-weekday">${w}</span>`).join('')}
      </div>

      <div class="dp-grid">
        ${daysHtml}
      </div>

      <div class="dp-footer">
        <div class="dp-selected-display">
          <span>Selected:</span> <strong>${formatShortDate(selectedDate)}</strong>
        </div>
        <div class="dp-footer-actions">
          <button type="button" class="dp-action-btn dp-action-today">Today</button>
          <button type="button" class="dp-action-btn dp-action-close">Close</button>
        </div>
      </div>
    `;

    attachPopupEvents();
  }

  /**
   * Attach internal popup events
   */
  function attachPopupEvents() {
    // Prev / Next Buttons
    popupEl.querySelector('.dp-btn-prev')?.addEventListener('click', (e) => {
      e.stopPropagation();
      viewMonth--;
      if (viewMonth < 0) {
        viewMonth = 11;
        viewYear--;
      }
      renderCalendar();
    });

    popupEl.querySelector('.dp-btn-next')?.addEventListener('click', (e) => {
      e.stopPropagation();
      viewMonth++;
      if (viewMonth > 11) {
        viewMonth = 0;
        viewYear++;
      }
      renderCalendar();
    });

    // Month & Year Selectors
    popupEl.querySelector('.dp-select-month')?.addEventListener('change', (e) => {
      e.stopPropagation();
      viewMonth = parseInt(e.target.value, 10);
      renderCalendar();
    });

    popupEl.querySelector('.dp-select-year')?.addEventListener('change', (e) => {
      e.stopPropagation();
      viewYear = parseInt(e.target.value, 10);
      renderCalendar();
    });

    // Day Click
    popupEl.querySelectorAll('.dp-day').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const d = parseInt(btn.dataset.day, 10);
        const m = parseInt(btn.dataset.month, 10);
        const y = parseInt(btn.dataset.year, 10);
        
        applyDateSelection(new Date(y, m, d));
        closePopup();
      });
    });

    // Today Button
    popupEl.querySelector('.dp-action-today')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const now = new Date();
      applyDateSelection(now);
      viewYear = now.getFullYear();
      viewMonth = now.getMonth();
      closePopup();
    });

    // Close Button
    popupEl.querySelector('.dp-action-close')?.addEventListener('click', (e) => {
      e.stopPropagation();
      closePopup();
    });
  }

  /**
   * Apply selected date
   */
  function applyDateSelection(newDate, silent = false) {
    selectedDate = newDate;
    viewYear = newDate.getFullYear();
    viewMonth = newDate.getMonth();
    
    const formatted = formatDate(newDate);
    inputEl.value = formatted;

    if (!silent) {
      // Trigger DOM events
      inputEl.dispatchEvent(new Event('input', { bubbles: true }));
      inputEl.dispatchEvent(new Event('change', { bubbles: true }));

      if (typeof onChange === 'function') {
        onChange(formatted, newDate);
      }
    }
  }

  /**
   * Open Popup
   */
  function openPopup() {
    if (isOpen) return;
    
    // Sync view with current input value
    const curDate = parseDate(inputEl.value);
    selectedDate = curDate;
    viewYear = curDate.getFullYear();
    viewMonth = curDate.getMonth();

    renderCalendar();
    popupEl.classList.add('open');
    popupEl.setAttribute('aria-hidden', 'false');
    isOpen = true;
  }

  /**
   * Close Popup
   */
  function closePopup() {
    if (!isOpen) return;
    popupEl.classList.remove('open');
    popupEl.setAttribute('aria-hidden', 'true');
    isOpen = false;
  }

  /**
   * Toggle Popup
   */
  function togglePopup() {
    if (isOpen) closePopup();
    else openPopup();
  }

  // Event: Input clicked or focused
  inputEl.addEventListener('click', () => {
    openPopup();
  });

  // Event: Calendar icon clicked
  if (buttonEl) {
    buttonEl.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      togglePopup();
    });
  }

  // Event: Manual typing in input (blur & Enter)
  const commitManualInput = () => {
    const val = inputEl.value.trim();
    if (!val) return;
    const parsed = parseDate(val);
    if (!isNaN(parsed.getTime())) {
      const formatted = formatDate(parsed);
      const changed = formatted !== formatDate(selectedDate);
      selectedDate = parsed;
      viewYear = parsed.getFullYear();
      viewMonth = parsed.getMonth();
      inputEl.value = formatted;
      if (isOpen) renderCalendar();
      if (changed && typeof onChange === 'function') {
        onChange(formatted, parsed);
      }
    }
  };

  inputEl.addEventListener('blur', commitManualInput);
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitManualInput();
      closePopup();
    }
  });

  // Event: Close on click outside
  document.addEventListener('click', (e) => {
    if (isOpen && !container.contains(e.target)) {
      closePopup();
    }
  });

  // Event: Close on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) {
      closePopup();
    }
  });

  return {
    open: openPopup,
    close: closePopup,
    toggle: togglePopup,
    setDate: (dateStr, silent = false) => {
      const d = parseDate(dateStr);
      applyDateSelection(d, silent);
    },
    getDate: () => formatDate(selectedDate),
    getDateObject: () => new Date(selectedDate.getTime())
  };
}
