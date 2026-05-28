/* ==========================================================================
   CHRONOHUB CORE LOGIC - VANILLA ES6 IMPLEMENTATION
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  
  // ==========================================================================
  // STATE MANAGEMENT
  // ==========================================================================
  
  let alarms = JSON.parse(localStorage.getItem('chrono_alarms')) || [];
  let currentTab = 'tab-alarms';
  let activeRingingAlarm = null;
  let audioContext = null;
  let synthIntervalId = null;
  let customAudioElement = null;
  let customSoundBlobUrl = null; // Stored URL of uploaded audio file
  let customSoundName = '';
  
  // Timer State
  let timerIntervalId = null;
  let timerTotalSeconds = 0;
  let timerRemainingSeconds = 0;
  let timerIsRunning = false;
  
  // Stopwatch State
  let stopwatchIntervalId = null;
  let stopwatchStartTime = 0;
  let stopwatchElapsedTime = 0;
  let stopwatchIsRunning = false;
  let stopwatchLaps = [];
  
  // Pre-configured Temp Snooze Alarms
  let snoozeAlarms = [];
  
  // To avoid duplicate ringing during the same minute
  let lastRungMinute = -1;

  // ==========================================================================
  // DOM ELEMENT REFERENCES
  // ==========================================================================
  
  // Tabs Navigation
  const tabButtons = document.querySelectorAll('.tab-btn');
  const tabPanes = document.querySelectorAll('.tab-pane');
  
  // Clock & Calendar
  const clockMain = document.getElementById('clock-main');
  const clockAmpm = document.getElementById('clock-ampm');
  const clockSeconds = document.getElementById('clock-seconds');
  const calendarText = document.getElementById('calendar-text');
  const currentWeekdayDots = document.querySelectorAll('#current-weekdays .day-dot');
  
  // Alarms UI
  const alarmsContainer = document.getElementById('alarms-container');
  const alarmCountBadge = document.getElementById('alarm-count');
  const emptyAlarmsState = document.getElementById('empty-alarms-state');
  const openAddAlarmBtn = document.getElementById('open-add-alarm-btn');
  const requestPermBtn = document.getElementById('request-perm-btn');
  const permStatusText = document.getElementById('perm-status-text');
  
  // Add Alarm Modal
  const addAlarmModal = document.getElementById('add-alarm-modal');
  const closeModalBtn = document.getElementById('close-modal-btn');
  const cancelAlarmSaveBtn = document.getElementById('cancel-alarm-save-btn');
  const saveAlarmBtn = document.getElementById('save-alarm-btn');
  const alarmHourInput = document.getElementById('alarm-hour');
  const alarmMinuteInput = document.getElementById('alarm-minute');
  const alarmLabelInput = document.getElementById('alarm-label-input');
  const modalTitle = document.getElementById('modal-title');
  const weekdayButtons = document.querySelectorAll('.weekday-selector .day-btn');
  const selectWeekdaysBtn = document.getElementById('select-weekdays-btn');
  const selectWeekendsBtn = document.getElementById('select-weekends-btn');
  const selectClearBtn = document.getElementById('select-clear-btn');
  const quickHourBtns = document.querySelectorAll('.quick-hour-btn');
  
  // Alarm Trigger Overlay
  const alarmTriggerScreen = document.getElementById('alarm-trigger-screen');
  const triggerLabel = document.getElementById('trigger-label');
  const triggerCurrentTime = document.getElementById('trigger-current-time');
  const triggerSnoozeBtn = document.getElementById('trigger-snooze-btn');
  const triggerDismissBtn = document.getElementById('trigger-dismiss-btn');
  const snoozeMinutesText = document.getElementById('snooze-minutes-text');
  
  // Timer Elements
  const timerDisplay = document.getElementById('timer-display');
  const timerRingBar = document.getElementById('timer-ring-bar');
  const timerPresets = document.querySelectorAll('.preset-btn');
  const timerSetupPanel = document.getElementById('timer-setup-panel');
  const timerHourInput = document.getElementById('timer-hour');
  const timerMinuteInput = document.getElementById('timer-minute');
  const timerSecondInput = document.getElementById('timer-second');
  const timerStartBtn = document.getElementById('timer-start-btn');
  const timerCancelBtn = document.getElementById('timer-cancel-btn');
  
  // Stopwatch Elements
  const stopwatchDisplay = document.getElementById('stopwatch-display');
  const stopwatchStartBtn = document.getElementById('stopwatch-start-btn');
  const stopwatchLapBtn = document.getElementById('stopwatch-lap-btn');
  const stopwatchResetBtn = document.getElementById('stopwatch-reset-btn');
  const stopwatchLapsPanel = document.getElementById('stopwatch-laps-panel');
  const stopwatchLapsList = document.getElementById('stopwatch-laps-list');
  
  // Settings Panel Elements
  const soundProfileSelect = document.getElementById('sound-profile-select');
  const testSoundBtn = document.getElementById('test-sound-btn');
  const customSoundUpload = document.getElementById('custom-sound-upload');
  const fileNameText = document.getElementById('file-name-text');
  const customSoundInfo = document.getElementById('custom-sound-info');
  const customSoundNameSpan = document.getElementById('custom-sound-name');
  const clearCustomSoundBtn = document.getElementById('clear-custom-sound-btn');
  const alarmVolumeSlider = document.getElementById('alarm-volume-slider');
  const volumeValDisplay = document.getElementById('volume-val-display');
  const snoozeDurationSelect = document.getElementById('snooze-duration-select');
  const systemNotificationToggle = document.getElementById('system-notification-toggle');
  const strobeEffectToggle = document.getElementById('strobe-effect-toggle');

  // Set default form-picker values for Add Alarm
  const defaultTime = new Date();
  alarmHourInput.value = String(defaultTime.getHours()).padStart(2, '0');
  alarmMinuteInput.value = String(defaultTime.getMinutes()).padStart(2, '0');

  // ==========================================================================
  // NAVIGATION & TAB SYSTEM
  // ==========================================================================
  
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-tab');
      switchTab(targetTab);
    });
  });
  
  function switchTab(tabId) {
    currentTab = tabId;
    
    // Toggle navigation button styles
    tabButtons.forEach(btn => {
      if (btn.getAttribute('data-tab') === tabId) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
    
    // Toggle active panels
    tabPanes.forEach(pane => {
      if (pane.id === tabId) {
        pane.classList.add('active');
      } else {
        pane.classList.remove('active');
      }
    });
  }

  // ==========================================================================
  // CLOCK ENGINE
  // ==========================================================================
  
  function updateClock() {
    const now = new Date();
    
    // Format Time elements
    let hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    
    // Digital clock is 12-hour formatted by default, but let's make it intuitive
    hours = hours % 12;
    hours = hours ? hours : 12; // Hour 0 should be 12
    const displayHours = String(hours).padStart(2, '0');
    
    // Render text values
    clockMain.textContent = `${displayHours}:${minutes}`;
    clockAmpm.textContent = ampm;
    clockSeconds.textContent = seconds;
    
    // Format Date elements
    const years = now.getFullYear();
    const months = now.getMonth() + 1;
    const dates = now.getDate();
    const days = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
    const displayDay = days[now.getDay()];
    calendarText.textContent = `${years}년 ${months}월 ${dates}일 ${displayDay}`;
    
    // Highlight Active Weekday
    const currentDayOfWeek = now.getDay(); // 0 is Sunday, 1 is Monday...
    currentWeekdayDots.forEach(dot => {
      const dataDayVal = parseInt(dot.getAttribute('data-day'));
      if (dataDayVal === currentDayOfWeek) {
        dot.classList.add('active');
      } else {
        dot.classList.remove('active');
      }
    });
    
    // Check alarms every second
    checkAlarms(now);
  }
  
  // Run loop immediately and then set interval
  updateClock();
  setInterval(updateClock, 1000);

  // ==========================================================================
  // NOTIFICATION SERVICE
  // ==========================================================================
  
  function checkNotificationPermission() {
    if (!('Notification' in window)) {
      requestPermBtn.style.display = 'none';
      return;
    }
    
    updateNotificationPermissionStatus(Notification.permission);
  }
  
  function updateNotificationPermissionStatus(status) {
    if (status === 'granted') {
      requestPermBtn.classList.remove('denied');
      requestPermBtn.classList.add('granted');
      permStatusText.textContent = '알림 연동 활성화됨';
      systemNotificationToggle.checked = true;
    } else if (status === 'denied') {
      requestPermBtn.classList.remove('granted');
      requestPermBtn.classList.add('denied');
      permStatusText.textContent = '알림 연동 차단됨';
      systemNotificationToggle.checked = false;
    } else {
      requestPermBtn.classList.remove('granted', 'denied');
      permStatusText.textContent = '알림 연동 비활성화';
      systemNotificationToggle.checked = false;
    }
  }
  
  requestPermBtn.addEventListener('click', () => {
    if (!('Notification' in window)) {
      alert('이 브라우저는 시스템 알림을 지원하지 않습니다.');
      return;
    }
    
    Notification.requestPermission().then(permission => {
      updateNotificationPermissionStatus(permission);
    });
  });
  
  systemNotificationToggle.addEventListener('change', (e) => {
    if (e.target.checked) {
      if (!('Notification' in window)) {
        alert('이 브라우저는 시스템 알림을 지원하지 않습니다.');
        e.target.checked = false;
        return;
      }
      Notification.requestPermission().then(permission => {
        updateNotificationPermissionStatus(permission);
        if (permission !== 'granted') {
          e.target.checked = false;
        }
      });
    } else {
      // Disabling visual toggling doesn't revoke browser settings, but sets state
      alert('더 이상 시스템 푸시 알림을 발송하지 않습니다.');
    }
  });

  checkNotificationPermission();

  // ==========================================================================
  // WEB AUDIO ALARM SYNTHESIZER
  // ==========================================================================
  
  function initAudioContext() {
    if (!audioContext) {
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }
  }
  
  // Custom Synthesizer Player for Premium Ringtones
  function playSynthesizedSound(profile) {
    initAudioContext();
    const volumeLevel = parseInt(alarmVolumeSlider.value) / 100;
    
    // Master Gain node to control volume
    const masterGain = audioContext.createGain();
    masterGain.gain.setValueAtTime(volumeLevel, audioContext.currentTime);
    masterGain.connect(audioContext.destination);
    
    let timeIndex = 0;
    
    function playTone(freq, type, duration, delay = 0) {
      const osc = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioContext.currentTime + delay);
      
      // Prevent clicking popping noises with smooth volume ramp
      gainNode.gain.setValueAtTime(0, audioContext.currentTime + delay);
      gainNode.gain.linearRampToValueAtTime(1, audioContext.currentTime + delay + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + delay + duration);
      
      osc.connect(gainNode);
      gainNode.connect(masterGain);
      
      osc.start(audioContext.currentTime + delay);
      osc.stop(audioContext.currentTime + delay + duration);
    }

    // Interval synthesis scheduler
    synthIntervalId = setInterval(() => {
      const step = timeIndex % 8;
      
      switch (profile) {
        case 'classic': // Classic rapid pulse buzzer
          if (step % 2 === 0) {
            playTone(880, 'square', 0.15);
            playTone(880, 'square', 0.15, 0.08);
          }
          break;
          
        case 'chimes': // Gentle Ambient Chimes
          if (step === 0) playTone(523.25, 'sine', 1.0); // C5
          if (step === 2) playTone(659.25, 'sine', 1.0, 0.1); // E5
          if (step === 4) playTone(783.99, 'sine', 1.0, 0.2); // G5
          if (step === 6) playTone(1046.50, 'sine', 1.0, 0.3); // C6
          break;
          
        case 'scifi': // Futuristic alien sweep
          const baseFreq = 300 + (step * 150);
          playTone(baseFreq, 'sawtooth', 0.3);
          playTone(baseFreq * 1.5, 'sine', 0.2, 0.1);
          break;
          
        case 'arpeggio': // Dynamic upbeat chord arpeggio
          const chords = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50, 1318.51];
          playTone(chords[step], 'triangle', 0.4);
          break;
          
        case 'pulsar': // Deep throbbing emergency pulsar
          playTone(220, 'sine', 0.4);
          playTone(225, 'sine', 0.4, 0.02); // Beat frequency interference
          playTone(440, 'triangle', 0.2, 0.1);
          break;
      }
      
      timeIndex++;
    }, 400);
  }
  
  function stopRingingSound() {
    if (synthIntervalId) {
      clearInterval(synthIntervalId);
      synthIntervalId = null;
    }
    if (customAudioElement) {
      customAudioElement.pause();
      customAudioElement.currentTime = 0;
    }
  }

  // Volume slider dynamic label update
  alarmVolumeSlider.addEventListener('input', (e) => {
    volumeValDisplay.textContent = e.target.value;
    if (customAudioElement) {
      customAudioElement.volume = parseInt(e.target.value) / 100;
    }
  });

  // Test sound button trigger
  testSoundBtn.addEventListener('click', () => {
    initAudioContext();
    if (synthIntervalId || (customAudioElement && !customAudioElement.paused)) {
      stopRingingSound();
      testSoundBtn.textContent = '소리 테스트';
      testSoundBtn.classList.remove('btn-danger');
      testSoundBtn.classList.add('btn-secondary');
    } else {
      testSoundBtn.textContent = '정지';
      testSoundBtn.classList.remove('btn-secondary');
      testSoundBtn.classList.add('btn-danger');
      
      const activeSoundProfile = soundProfileSelect.value;
      
      if (customSoundBlobUrl) {
        playCustomAudio(customSoundBlobUrl);
      } else {
        playSynthesizedSound(activeSoundProfile);
      }
      
      // Auto-stop test sound after 4 seconds to be polite
      setTimeout(() => {
        if (testSoundBtn.textContent === '정지') {
          stopRingingSound();
          testSoundBtn.textContent = '소리 테스트';
          testSoundBtn.classList.remove('btn-danger');
          testSoundBtn.classList.add('btn-secondary');
        }
      }, 5000);
    }
  });

  // Custom Audio upload logic
  customSoundUpload.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    customSoundName = file.name;
    
    // Revoke previous blob url if existing
    if (customSoundBlobUrl) {
      URL.revokeObjectURL(customSoundBlobUrl);
    }
    
    // Create direct Object URL from the file
    customSoundBlobUrl = URL.createObjectURL(file);
    
    // Update UI elements
    fileNameText.textContent = file.name;
    customSoundNameSpan.textContent = file.name;
    customSoundInfo.style.display = 'flex';
  });
  
  clearCustomSoundBtn.addEventListener('click', () => {
    if (customSoundBlobUrl) {
      URL.revokeObjectURL(customSoundBlobUrl);
      customSoundBlobUrl = null;
    }
    customSoundName = '';
    customSoundUpload.value = '';
    fileNameText.textContent = '기기에서 오디오 파일 선택';
    customSoundInfo.style.display = 'none';
  });
  
  function playCustomAudio(url) {
    if (!customAudioElement) {
      customAudioElement = new Audio();
    }
    customAudioElement.src = url;
    customAudioElement.loop = true;
    customAudioElement.volume = parseInt(alarmVolumeSlider.value) / 100;
    customAudioElement.play().catch(err => {
      console.warn("Autoplay was blocked by browser. Using synth fallback.", err);
      playSynthesizedSound(soundProfileSelect.value);
    });
  }

  // ==========================================================================
  // ALARM CORE SERVICE (ADD, RENDER, CHECK)
  // ==========================================================================
  
  let activeEditingAlarmId = null;
  let selectedWeekdays = []; // Days indices active
  
  openAddAlarmBtn.addEventListener('click', () => {
    openAlarmModal();
  });
  
  function openAlarmModal(alarm = null) {
    initAudioContext();
    addAlarmModal.classList.add('active');
    
    if (alarm) {
      modalTitle.textContent = '알람 편집';
      alarmHourInput.value = String(alarm.hour).padStart(2, '0');
      alarmMinuteInput.value = String(alarm.minute).padStart(2, '0');
      alarmLabelInput.value = alarm.label;
      selectedWeekdays = [...alarm.repeatDays];
      activeEditingAlarmId = alarm.id;
    } else {
      modalTitle.textContent = '새 알람 추가';
      const now = new Date();
      alarmHourInput.value = String(now.getHours()).padStart(2, '0');
      alarmMinuteInput.value = String(now.getMinutes()).padStart(2, '0');
      alarmLabelInput.value = '';
      selectedWeekdays = [];
      activeEditingAlarmId = null;
    }
    
    updateWeekdayUI();
  }
  
  function closeAlarmModal() {
    addAlarmModal.classList.remove('active');
  }
  
  closeModalBtn.addEventListener('click', closeAlarmModal);
  cancelAlarmSaveBtn.addEventListener('click', closeAlarmModal);
  
  // Quick Hours selector triggers
  quickHourBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const val = parseInt(btn.getAttribute('data-val'));
      alarmHourInput.value = String(val).padStart(2, '0');
    });
  });

  // Weekday selection logic inside Modal
  weekdayButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const day = parseInt(btn.getAttribute('data-day'));
      const index = selectedWeekdays.indexOf(day);
      
      if (index > -1) {
        selectedWeekdays.splice(index, 1);
      } else {
        selectedWeekdays.push(day);
      }
      
      updateWeekdayUI();
    });
  });
  
  function updateWeekdayUI() {
    weekdayButtons.forEach(btn => {
      const day = parseInt(btn.getAttribute('data-day'));
      if (selectedWeekdays.includes(day)) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }
  
  selectWeekdaysBtn.addEventListener('click', () => {
    selectedWeekdays = [1, 2, 3, 4, 5];
    updateWeekdayUI();
  });
  
  selectWeekendsBtn.addEventListener('click', () => {
    selectedWeekdays = [0, 6];
    updateWeekdayUI();
  });
  
  selectClearBtn.addEventListener('click', () => {
    selectedWeekdays = [];
    updateWeekdayUI();
  });
  
  // Save Alarm event
  saveAlarmBtn.addEventListener('click', () => {
    let hour = parseInt(alarmHourInput.value);
    let minute = parseInt(alarmMinuteInput.value);
    
    if (isNaN(hour) || hour < 0 || hour > 23) {
      alert('0시부터 23시 사이의 유효한 시간을 입력해 주세요.');
      return;
    }
    if (isNaN(minute) || minute < 0 || minute > 59) {
      alert('0분부터 59분 사이의 유효한 분을 입력해 주세요.');
      return;
    }
    
    const label = alarmLabelInput.value.trim() || '알람';
    
    if (activeEditingAlarmId) {
      // Modify existing
      alarms = alarms.map(a => {
        if (a.id === activeEditingAlarmId) {
          return { ...a, hour, minute, label, repeatDays: [...selectedWeekdays] };
        }
        return a;
      });
    } else {
      // Create new
      const newAlarm = {
        id: 'alarm_' + Date.now(),
        hour,
        minute,
        label,
        repeatDays: [...selectedWeekdays],
        enabled: true
      };
      alarms.push(newAlarm);
    }
    
    saveAlarmsToStorage();
    renderAlarms();
    closeAlarmModal();
  });
  
  function saveAlarmsToStorage() {
    localStorage.setItem('chrono_alarms', JSON.stringify(alarms));
  }
  
  function renderAlarms() {
    alarmsContainer.innerHTML = '';
    
    // Sort alarms logically by Hour then Minute
    const sortedAlarms = [...alarms].sort((a, b) => {
      if (a.hour !== b.hour) return a.hour - b.hour;
      return a.minute - b.minute;
    });
    
    alarmCountBadge.textContent = alarms.length;
    
    if (sortedAlarms.length === 0) {
      emptyAlarmsState.style.display = 'block';
      alarmsContainer.appendChild(emptyAlarmsState);
      return;
    }
    
    emptyAlarmsState.style.display = 'none';
    
    sortedAlarms.forEach(alarm => {
      const alarmCard = document.createElement('div');
      alarmCard.className = `glass-card alarm-card ${alarm.enabled ? '' : 'disabled'}`;
      alarmCard.id = alarm.id;
      
      const ampmLabel = alarm.hour >= 12 ? '오후' : '오전';
      let displayHour = alarm.hour % 12;
      displayHour = displayHour ? displayHour : 12;
      const displayMin = String(alarm.minute).padStart(2, '0');
      
      // Setup HTML
      alarmCard.innerHTML = `
        <div class="alarm-card-header">
          <span class="alarm-card-label" title="${alarm.label}">${alarm.label}</span>
          <button class="alarm-card-delete" data-id="${alarm.id}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              <line x1="10" y1="11" x2="10" y2="17"></line>
              <line x1="14" y1="11" x2="14" y2="17"></line>
            </svg>
          </button>
        </div>
        <div class="alarm-card-time-row" style="cursor: pointer;">
          <span class="alarm-card-time">${String(displayHour).padStart(2, '0')}:${displayMin}</span>
          <span class="alarm-card-ampm">${ampmLabel}</span>
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: auto;">
          <div class="alarm-card-weekdays">
            <span class="alarm-mini-day ${alarm.repeatDays.includes(1) ? 'active' : ''}">월</span>
            <span class="alarm-mini-day ${alarm.repeatDays.includes(2) ? 'active' : ''}">화</span>
            <span class="alarm-mini-day ${alarm.repeatDays.includes(3) ? 'active' : ''}">수</span>
            <span class="alarm-mini-day ${alarm.repeatDays.includes(4) ? 'active' : ''}">목</span>
            <span class="alarm-mini-day ${alarm.repeatDays.includes(5) ? 'active' : ''}">금</span>
            <span class="alarm-mini-day ${alarm.repeatDays.includes(6) ? 'active' : ''}" style="color: #60a5fa;">토</span>
            <span class="alarm-mini-day ${alarm.repeatDays.includes(0) ? 'active' : ''}" style="color: #f87171;">일</span>
          </div>
          <label class="switch">
            <input type="checkbox" class="alarm-toggle-input" data-id="${alarm.id}" ${alarm.enabled ? 'checked' : ''}>
            <span class="slider round"></span>
          </label>
        </div>
      `;
      
      // Wire Event Listeners
      // Delete button
      alarmCard.querySelector('.alarm-card-delete').addEventListener('click', (e) => {
        e.stopPropagation();
        deleteAlarm(alarm.id);
      });
      
      // Clicking clock time triggers editing
      alarmCard.querySelector('.alarm-card-time-row').addEventListener('click', () => {
        openAlarmModal(alarm);
      });
      
      // Toggle Switch
      alarmCard.querySelector('.alarm-toggle-input').addEventListener('change', (e) => {
        toggleAlarm(alarm.id, e.target.checked);
      });
      
      alarmsContainer.appendChild(alarmCard);
    });
  }
  
  function deleteAlarm(id) {
    alarms = alarms.filter(a => a.id !== id);
    saveAlarmsToStorage();
    renderAlarms();
  }
  
  function toggleAlarm(id, status) {
    alarms = alarms.map(a => {
      if (a.id === id) {
        return { ...a, enabled: status };
      }
      return a;
    });
    saveAlarmsToStorage();
    
    // Toggle active visually
    const cardEl = document.getElementById(id);
    if (cardEl) {
      if (status) {
        cardEl.classList.remove('disabled');
      } else {
        cardEl.classList.add('disabled');
      }
    }
  }

  // Initial alarm render
  renderAlarms();

  // ==========================================================================
  // ALARM DETECTOR LOOP & TRIGGER SCREEN
  // ==========================================================================
  
  function checkAlarms(now) {
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    const currentDay = now.getDay();
    const currentSeconds = now.getSeconds();
    
    // Clear ringing overlay if it's been active for > 3 minutes automatically (failsafe)
    // Actually, keep it until user interacts, but let's keep it clean
    
    // Avoid double trigger in the same minute
    if (currentMinute === lastRungMinute && currentSeconds < 5) {
      return;
    }
    
    // Reset minute tracking once it goes to the next minute
    if (currentMinute !== lastRungMinute) {
      lastRungMinute = -1;
    }
    
    let alarmToTrigger = null;
    
    // 1. Check temporary Snooze alarms first
    const matchedSnoozeIndex = snoozeAlarms.findIndex(sa => sa.hour === currentHour && sa.minute === currentMinute);
    if (matchedSnoozeIndex > -1) {
      alarmToTrigger = snoozeAlarms[matchedSnoozeIndex];
      // Remove this temporary snooze alarm from registry
      snoozeAlarms.splice(matchedSnoozeIndex, 1);
    }
    
    // 2. Check standard persistent alarms
    if (!alarmToTrigger) {
      alarmToTrigger = alarms.find(a => {
        if (!a.enabled) return false;
        if (a.hour !== currentHour || a.minute !== currentMinute) return false;
        
        // If specific repeat days are set, check if today is matching
        if (a.repeatDays.length > 0) {
          return a.repeatDays.includes(currentDay);
        }
        
        // If no repeat days, it behaves as a one-shot alarm. 
        // We will turn it off after it rings!
        return true;
      });
      
      // Auto-disable one-shot alarms
      if (alarmToTrigger && alarmToTrigger.repeatDays.length === 0) {
        setTimeout(() => {
          toggleAlarm(alarmToTrigger.id, false);
          renderAlarms();
        }, 1000);
      }
    }
    
    // Fire the alarm if matched!
    if (alarmToTrigger) {
      lastRungMinute = currentMinute;
      fireAlarm(alarmToTrigger);
    }
  }
  
  function fireAlarm(alarm) {
    activeRingingAlarm = alarm;
    
    // Display visual overlay
    const displayHour = alarm.hour % 12 === 0 ? 12 : alarm.hour % 12;
    const ampmStr = alarm.hour >= 12 ? 'PM' : 'AM';
    const displayMin = String(alarm.minute).padStart(2, '0');
    
    triggerCurrentTime.textContent = `${String(displayHour).padStart(2, '0')}:${displayMin} ${ampmStr}`;
    triggerLabel.textContent = alarm.label || 'ChronoHub 스마트 알람';
    
    // Load custom snooze interval configuration
    const snoozeDuration = parseInt(snoozeDurationSelect.value);
    snoozeMinutesText.textContent = snoozeDuration;
    
    // Strobe dynamic flashes
    if (strobeEffectToggle.checked) {
      alarmTriggerScreen.classList.add('strobe-mode');
    } else {
      alarmTriggerScreen.classList.remove('strobe-mode');
    }
    
    alarmTriggerScreen.classList.add('active');
    
    // Play sound!
    if (customSoundBlobUrl) {
      playCustomAudio(customSoundBlobUrl);
    } else {
      playSynthesizedSound(soundProfileSelect.value);
    }
    
    // Fire desktop push notification
    if (systemNotificationToggle.checked && Notification.permission === 'granted') {
      new Notification(`🔔 ${alarm.label || 'ChronoHub 알람'}`, {
        body: `지금은 ${String(alarm.hour).padStart(2, '0')}시 ${displayMin}분입니다!`,
        icon: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%234f46e5"><circle cx="12" cy="12" r="10"></circle></svg>',
        requireInteraction: true
      });
    }
  }
  
  // Snooze action
  triggerSnoozeBtn.addEventListener('click', () => {
    if (!activeRingingAlarm) return;
    
    stopRingingSound();
    
    // Calculate snooze destination time
    const snoozeMinutes = parseInt(snoozeDurationSelect.value);
    const now = new Date();
    now.setMinutes(now.getMinutes() + snoozeMinutes);
    
    const snoozedAlarm = {
      id: 'snooze_' + Date.now(),
      hour: now.getHours(),
      minute: now.getMinutes(),
      label: `💤 스누즈 - ${activeRingingAlarm.label}`,
      repeatDays: [] // Temporary alarm
    };
    
    snoozeAlarms.push(snoozedAlarm);
    
    alarmTriggerScreen.classList.remove('active');
    activeRingingAlarm = null;
    
    alert(`${snoozeMinutes}분 뒤에 알람이 다시 울립니다!`);
  });
  
  // Dismiss action
  triggerDismissBtn.addEventListener('click', () => {
    if (!activeRingingAlarm) return;
    
    stopRingingSound();
    alarmTriggerScreen.classList.remove('active');
    activeRingingAlarm = null;
  });

  // ==========================================================================
  // COUNTDOWN TIMER
  // ==========================================================================
  
  function updateTimerDisplay() {
    const hours = Math.floor(timerRemainingSeconds / 3600);
    const minutes = Math.floor((timerRemainingSeconds % 3600) / 60);
    const seconds = timerRemainingSeconds % 60;
    
    timerDisplay.textContent = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    
    // SVG Progress Arc offset update
    if (timerTotalSeconds > 0) {
      const progress = timerRemainingSeconds / timerTotalSeconds;
      const strokeOffset = 628 - (progress * 628);
      timerRingBar.style.strokeDashoffset = strokeOffset;
    } else {
      timerRingBar.style.strokeDashoffset = 628;
    }
  }
  
  // Preset buttons triggers
  timerPresets.forEach(btn => {
    btn.addEventListener('click', () => {
      initAudioContext();
      const addSeconds = parseInt(btn.getAttribute('data-sec'));
      
      let currentInputSecs = (parseInt(timerHourInput.value) || 0) * 3600 +
                             (parseInt(timerMinuteInput.value) || 0) * 60 +
                             (parseInt(timerSecondInput.value) || 0);
      
      currentInputSecs += addSeconds;
      
      const newHrs = Math.floor(currentInputSecs / 3600);
      const newMins = Math.floor((currentInputSecs % 3600) / 60);
      const newSecs = currentInputSecs % 60;
      
      timerHourInput.value = newHrs;
      timerMinuteInput.value = newMins;
      timerSecondInput.value = newSecs;
    });
  });
  
  timerStartBtn.addEventListener('click', () => {
    initAudioContext();
    
    if (timerIsRunning) {
      // Pause
      clearInterval(timerIntervalId);
      timerIsRunning = false;
      timerStartBtn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="btn-icon">
          <polygon points="5 3 19 12 5 21 5 3"></polygon>
        </svg>
        재개
      `;
    } else {
      // Start or Resume
      if (timerRemainingSeconds === 0) {
        const hrs = parseInt(timerHourInput.value) || 0;
        const mins = parseInt(timerMinuteInput.value) || 0;
        const secs = parseInt(timerSecondInput.value) || 0;
        
        timerTotalSeconds = hrs * 3600 + mins * 60 + secs;
        timerRemainingSeconds = timerTotalSeconds;
      }
      
      if (timerRemainingSeconds <= 0) {
        alert('시간을 1초 이상으로 설정해 주세요!');
        return;
      }
      
      timerSetupPanel.style.display = 'none';
      timerCancelBtn.disabled = false;
      timerIsRunning = true;
      
      timerStartBtn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="btn-icon">
          <rect x="6" y="4" width="4" height="16"></rect>
          <rect x="14" y="4" width="4" height="16"></rect>
        </svg>
        일시정지
      `;
      timerStartBtn.classList.remove('btn-success');
      timerStartBtn.classList.add('btn-warning');
      
      timerIntervalId = setInterval(() => {
        timerRemainingSeconds--;
        updateTimerDisplay();
        
        if (timerRemainingSeconds <= 0) {
          clearInterval(timerIntervalId);
          timerFinished();
        }
      }, 1000);
    }
  });
  
  timerCancelBtn.addEventListener('click', () => {
    clearInterval(timerIntervalId);
    timerIsRunning = false;
    timerRemainingSeconds = 0;
    timerTotalSeconds = 0;
    
    updateTimerDisplay();
    
    timerSetupPanel.style.display = 'block';
    timerCancelBtn.disabled = true;
    
    timerStartBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="btn-icon">
        <polygon points="5 3 19 12 5 21 5 3"></polygon>
      </svg>
      시작
    `;
    timerStartBtn.classList.remove('btn-warning');
    timerStartBtn.classList.add('btn-success');
  });
  
  function timerFinished() {
    timerIsRunning = false;
    timerRemainingSeconds = 0;
    timerTotalSeconds = 0;
    
    updateTimerDisplay();
    
    timerSetupPanel.style.display = 'block';
    timerCancelBtn.disabled = true;
    
    timerStartBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="btn-icon">
        <polygon points="5 3 19 12 5 21 5 3"></polygon>
      </svg>
      시작
    `;
    timerStartBtn.classList.remove('btn-warning');
    timerStartBtn.classList.add('btn-success');
    
    // Trigger Timer Fired Notification screen!
    const dummyTimerAlarm = {
      hour: new Date().getHours(),
      minute: new Date().getMinutes(),
      label: '⏱️ 타이머 종료!',
      repeatDays: []
    };
    
    fireAlarm(dummyTimerAlarm);
  }

  // ==========================================================================
  // PRECISION STOPWATCH
  // ==========================================================================
  
  function updateStopwatchDisplay() {
    const totalMs = stopwatchElapsedTime;
    
    const hours = Math.floor(totalMs / 3600000);
    const minutes = Math.floor((totalMs % 3600000) / 60000);
    const seconds = Math.floor((totalMs % 60000) / 1000);
    const ms = Math.floor((totalMs % 1000) / 10); // Display double digits
    
    const displayH = String(hours).padStart(2, '0');
    const displayM = String(minutes).padStart(2, '0');
    const displayS = String(seconds).padStart(2, '0');
    const displayMs = String(ms).padStart(2, '0');
    
    stopwatchDisplay.innerHTML = `${displayH}:${displayM}:${displayS}<span class="ms">.${displayMs}</span>`;
  }
  
  stopwatchStartBtn.addEventListener('click', () => {
    initAudioContext();
    
    if (stopwatchIsRunning) {
      // Pause
      clearInterval(stopwatchIntervalId);
      stopwatchElapsedTime += performance.now() - stopwatchStartTime;
      stopwatchIsRunning = false;
      
      stopwatchStartBtn.textContent = '재개';
      stopwatchStartBtn.classList.remove('btn-warning');
      stopwatchStartBtn.classList.add('btn-success');
      
      stopwatchLapBtn.disabled = true;
      stopwatchResetBtn.disabled = false;
    } else {
      // Start
      stopwatchStartTime = performance.now();
      stopwatchIsRunning = true;
      
      stopwatchStartBtn.textContent = '일시정지';
      stopwatchStartBtn.classList.remove('btn-success');
      stopwatchStartBtn.classList.add('btn-warning');
      
      stopwatchLapBtn.disabled = false;
      stopwatchResetBtn.disabled = true;
      
      stopwatchIntervalId = setInterval(() => {
        const delta = performance.now() - stopwatchStartTime;
        const currentElapsed = stopwatchElapsedTime + delta;
        
        // Render
        const totalMs = currentElapsed;
        const hours = Math.floor(totalMs / 3600000);
        const minutes = Math.floor((totalMs % 3600000) / 60000);
        const seconds = Math.floor((totalMs % 60000) / 1000);
        const ms = Math.floor((totalMs % 1000) / 10);
        
        stopwatchDisplay.innerHTML = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}<span class="ms">.${String(ms).padStart(2, '0')}</span>`;
      }, 10);
    }
  });
  
  stopwatchLapBtn.addEventListener('click', () => {
    const delta = performance.now() - stopwatchStartTime;
    const currentElapsed = stopwatchElapsedTime + delta;
    
    const lapNumber = stopwatchLaps.length + 1;
    
    // Calculate difference with previous lap
    let lapDiff = currentElapsed;
    if (stopwatchLaps.length > 0) {
      lapDiff = currentElapsed - stopwatchLaps[stopwatchLaps.length - 1].cumulativeTime;
    }
    
    const lapItem = {
      number: lapNumber,
      lapTime: formatMs(lapDiff),
      cumulativeTime: currentElapsed,
      cumulativeFormatted: formatMs(currentElapsed)
    };
    
    stopwatchLaps.push(lapItem);
    
    // UI rendering
    stopwatchLapsPanel.style.display = 'block';
    
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>#${lapItem.number}</td>
      <td>${lapItem.lapTime}</td>
      <td>${lapItem.cumulativeFormatted}</td>
    `;
    
    // Prepend to show latest lap first
    stopwatchLapsList.insertBefore(tr, stopwatchLapsList.firstChild);
  });
  
  stopwatchResetBtn.addEventListener('click', () => {
    clearInterval(stopwatchIntervalId);
    stopwatchIsRunning = false;
    stopwatchElapsedTime = 0;
    stopwatchLaps = [];
    
    updateStopwatchDisplay();
    
    stopwatchStartBtn.textContent = '시작';
    stopwatchStartBtn.classList.remove('btn-warning');
    stopwatchStartBtn.classList.add('btn-success');
    
    stopwatchLapBtn.disabled = true;
    stopwatchResetBtn.disabled = true;
    
    stopwatchLapsList.innerHTML = '';
    stopwatchLapsPanel.style.display = 'none';
  });
  
  function formatMs(msTotal) {
    const hours = Math.floor(msTotal / 3600000);
    const minutes = Math.floor((msTotal % 3600000) / 60000);
    const seconds = Math.floor((msTotal % 60000) / 1000);
    const ms = Math.floor((msTotal % 1000) / 10);
    
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
  }

});
