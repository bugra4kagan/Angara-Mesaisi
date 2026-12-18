import { CareerMode, DialogueSession, PortraitFrameId } from '../types/game';
import { getDriverPortrait, renderComicPortraitHtml } from '../art/portraits';
import { renderPixelIconHtml } from '../art/pixelIcons';
import { isSpeechRecognitionSupported, MicSession, startTurkishMicInput } from '../systems/dialogueEngine';
import { sound } from '../systems/audio';

export class DialogueModal {
  readonly root: HTMLElement;
  private panel: HTMLElement;
  private ribbonEl: HTMLElement;
  private tensionBox: HTMLElement;
  private tensionValEl: HTMLElement;
  private tensionFillEl: HTMLElement;
  private driverPortraitEl: HTMLElement;
  private speakerPortraitEl: HTMLElement;
  private speakerTagEl: HTMLElement;
  private chatHistoryEl: HTMLElement;
  private bubbleSpeakerEl: HTMLElement;
  private bubbleTextEl: HTMLElement;
  private bubbleSubEl: HTMLElement;
  private choicesWrap: HTMLElement;
  private freeChatForm: HTMLFormElement;
  private freeChatInput: HTMLInputElement;
  private micBtn: HTMLButtonElement;
  private continueBtn: HTMLButtonElement;

  private currentSession: DialogueSession | null = null;
  private currentCareer: CareerMode = 'taxi';
  private activeMic: MicSession | null = null;
  private viewportHandler: (() => void) | null = null;
  private isSubmittingFreeMsg = false;
  private isSubmittingChoice = false;

  constructor() {
    this.root = document.createElement('div');
    this.root.className = 'dialogue-overlay';
    this.root.setAttribute('role', 'region');
    this.root.setAttribute('aria-label', 'Karakter diyaloğu');

    this.panel = document.createElement('div');
    this.panel.className = 'comic-panel';

    // Original Ankara Blue Municipal Street-Sign Top Header Bar
    const headerBar = document.createElement('div');
    headerBar.className = 'comic-location-header';
    const badge06 = document.createElement('span');
    badge06.className = 'comic-location-06';
    badge06.textContent = '06';
    this.ribbonEl = document.createElement('div');
    this.ribbonEl.className = 'comic-location-ribbon';
    headerBar.append(badge06, this.ribbonEl);

    const inner = document.createElement('div');
    inner.className = 'comic-panel-inner';

    // Live Tension Indicator inside panel (for Rival Taxi confrontations!)
    this.tensionBox = document.createElement('div');
    this.tensionBox.className = 'dialogue-tension-box is-hidden';
    const tHead = document.createElement('div');
    tHead.className = 'rival-tension-head';
    const tLabel = document.createElement('span');
    tLabel.textContent = 'KARŞILAŞMA GERİLİMİ';
    this.tensionValEl = document.createElement('span');
    this.tensionValEl.textContent = '%42';
    tHead.append(tLabel, this.tensionValEl);
    const tTrack = document.createElement('div');
    tTrack.className = 'rival-tension-track';
    this.tensionFillEl = document.createElement('div');
    this.tensionFillEl.className = 'rival-tension-fill';
    tTrack.appendChild(this.tensionFillEl);
    this.tensionBox.append(tHead, tTrack);

    // Side-by-side driver and speaker portraits
    const portraitsRow = document.createElement('div');
    portraitsRow.className = 'comic-portraits-row';

    const driverCard = document.createElement('div');
    driverCard.className = 'portrait-card';
    this.driverPortraitEl = document.createElement('div');
    this.driverPortraitEl.style.width = '100%';
    this.driverPortraitEl.style.height = '100%';
    const driverTag = document.createElement('span');
    driverTag.className = 'portrait-name-tag';
    driverTag.textContent = 'SEN';
    driverCard.append(this.driverPortraitEl, driverTag);

    const speakerCard = document.createElement('div');
    speakerCard.className = 'portrait-card';
    this.speakerPortraitEl = document.createElement('div');
    this.speakerPortraitEl.style.width = '100%';
    this.speakerPortraitEl.style.height = '100%';
    this.speakerTagEl = document.createElement('span');
    this.speakerTagEl.className = 'portrait-name-tag';
    speakerCard.append(this.speakerPortraitEl, this.speakerTagEl);

    portraitsRow.append(driverCard, speakerCard);

    // Compact multi-turn conversation history log (shows prior turns cleanly during free chat)
    this.chatHistoryEl = document.createElement('div');
    this.chatHistoryEl.className = 'chat-history-log is-hidden';

    // Copper-accented Speech Bubble
    const bubble = document.createElement('div');
    bubble.className = 'speech-bubble';
    this.bubbleSpeakerEl = document.createElement('div');
    this.bubbleSpeakerEl.className = 'speech-speaker';
    this.bubbleTextEl = document.createElement('div');
    this.bubbleTextEl.className = 'speech-text';
    this.bubbleSubEl = document.createElement('div');
    this.bubbleSubEl.className = 'speech-sub';
    bubble.append(this.bubbleSpeakerEl, this.bubbleTextEl, this.bubbleSubEl);

    // Numbered Choices Stack
    this.choicesWrap = document.createElement('div');
    this.choicesWrap.className = 'choices-stack';

    // Offline Free Conversation Bar
    this.freeChatForm = document.createElement('form');
    this.freeChatForm.className = 'free-chat-bar';

    this.freeChatInput = document.createElement('input');
    this.freeChatInput.type = 'text';
    this.freeChatInput.className = 'free-chat-input';
    this.freeChatInput.placeholder = 'Serbest konuş: kendi cevabını yaz...';
    this.freeChatInput.maxLength = 140;
    this.freeChatInput.autocomplete = 'off';
    this.freeChatInput.enterKeyHint = 'send';
    this.freeChatInput.addEventListener('focus', () => {
      this.syncMobileKeyboardOffset();
      window.setTimeout(() => this.syncMobileKeyboardOffset(), 260);
    });
    this.freeChatInput.addEventListener('blur', () => {
      window.setTimeout(() => this.syncMobileKeyboardOffset(), 120);
    });

    this.micBtn = document.createElement('button');
    this.micBtn.type = 'button';
    this.micBtn.className = 'free-chat-mic';
    this.micBtn.setAttribute('aria-label', 'Mikrofon ile Türkçe konuş');
    this.micBtn.innerHTML = renderPixelIconHtml('mic', 22);
    this.micBtn.addEventListener('click', () => this.toggleMic());

    const sendBtn = document.createElement('button');
    sendBtn.type = 'submit';
    sendBtn.className = 'free-chat-send';
    sendBtn.textContent = 'SÖYLE';

    this.freeChatForm.append(this.freeChatInput, this.micBtn, sendBtn);
    this.freeChatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (this.isSubmittingFreeMsg) return;
      const val = this.freeChatInput.value.trim();
      if (!val || !this.currentSession?.onFreeMessage) return;
      this.isSubmittingFreeMsg = true;
      try {
        sound.playClick();
        this.freeChatInput.value = '';
        this.currentSession.onFreeMessage(val);
      } finally {
        this.isSubmittingFreeMsg = false;
      }
    });

    this.continueBtn = document.createElement('button');
    this.continueBtn.type = 'button';
    this.continueBtn.className = 'comic-btn comic-btn--yellow continue-big-btn';
    this.continueBtn.textContent = 'DEVAM';
    this.continueBtn.addEventListener('click', () => {
      sound.playClick();
      this.freeChatInput.blur();
      this.stopMic();
      this.currentSession?.onContinue?.();
    });

    inner.append(
      this.tensionBox,
      portraitsRow,
      this.chatHistoryEl,
      bubble,
      this.choicesWrap,
      this.freeChatForm,
      this.continueBtn
    );

    this.panel.append(headerBar, inner);
    this.root.appendChild(this.panel);
  }

  private toggleMic(): void {
    if (this.activeMic) {
      this.stopMic();
      return;
    }
    if (!isSpeechRecognitionSupported()) {
      this.bubbleSubEl.textContent = 'Bu tarayıcı ses tanımayı desteklemiyor — yazarak konuşabilirsin.';
      return;
    }
    this.micBtn.classList.add('is-listening');
    this.bubbleSubEl.textContent = 'Dinleniyor... Türkçe konuşabilirsin (izin gerekebilir).';
    this.activeMic = startTurkishMicInput({
      onResult: (transcript) => {
        this.freeChatInput.value = transcript;
        if (this.currentSession?.onFreeMessage) {
          this.currentSession.onFreeMessage(transcript);
          this.freeChatInput.value = '';
        }
      },
      onError: (msg) => {
        this.bubbleSubEl.textContent = msg;
      },
      onEnd: () => {
        this.activeMic = null;
        this.micBtn.classList.remove('is-listening');
      },
    });
  }

  private stopMic(): void {
    if (this.activeMic) {
      this.activeMic.stop();
      this.activeMic = null;
    }
    this.micBtn.classList.remove('is-listening');
  }

  private syncMobileKeyboardOffset(): void {
    const vv = window.visualViewport;
    if (!vv) return;
    const keyboardHeight = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    this.root.style.paddingBottom = keyboardHeight > 60 ? `${Math.round(keyboardHeight + 8)}px` : '';
  }

  private bindViewportListener(): void {
    if (this.viewportHandler || !window.visualViewport) return;
    this.viewportHandler = () => this.syncMobileKeyboardOffset();
    window.visualViewport.addEventListener('resize', this.viewportHandler);
    window.visualViewport.addEventListener('scroll', this.viewportHandler);
  }

  private unbindViewportListener(): void {
    if (this.viewportHandler && window.visualViewport) {
      window.visualViewport.removeEventListener('resize', this.viewportHandler);
      window.visualViewport.removeEventListener('scroll', this.viewportHandler);
    }
    this.viewportHandler = null;
    this.root.style.paddingBottom = '';
  }

  open(session: DialogueSession, career: CareerMode, driverPortraitId?: string, frame: PortraitFrameId = 'none'): void {
    const opening = !this.currentSession;
    this.currentSession = session;
    this.currentCareer = career;

    this.ribbonEl.textContent = session.locationCaption;

    if (typeof session.tensionMeter === 'number') {
      this.tensionBox.classList.remove('is-hidden');
      const pct = Math.max(0, Math.min(100, Math.round(session.tensionMeter)));
      this.tensionValEl.textContent = `%${pct}`;
      this.tensionFillEl.style.width = `${pct}%`;
    } else {
      this.tensionBox.classList.add('is-hidden');
    }

    const driverSpec = getDriverPortrait(this.currentCareer, driverPortraitId);
    const card = this.driverPortraitEl.parentElement;
    for (const id of ['frame_gold_crest', 'frame_vip_emerald', 'frame_ankara_sunset']) {
      card?.classList.toggle(`portrait-frame-${id}`, frame === id);
    }
    this.driverPortraitEl.innerHTML = renderComicPortraitHtml(
      driverSpec,
      session.driverMood,
      'Senin portren'
    );
    this.speakerPortraitEl.innerHTML = renderComicPortraitHtml(
      session.speakerPortrait,
      session.speakerMood,
      session.speakerName
    );
    this.speakerTagEl.textContent = session.speakerName;
    this.bubbleSpeakerEl.textContent = session.speakerName;
    this.bubbleTextEl.textContent = session.text;
    this.bubbleSubEl.textContent = session.subInfo ?? '';
    this.bubbleSubEl.style.display = session.subInfo ? 'block' : 'none';

    // Render prior conversation turns cleanly in multi-turn chat sessions (strict chronological order!)
    const history = session.chatHistory ?? [];
    this.chatHistoryEl.replaceChildren();
    if (history.length > 1) {
      this.chatHistoryEl.classList.remove('is-hidden');
      // Show previous turns (excluding the latest passenger line already highlighted in the main bubble)
      const endIdx = history[history.length - 1]?.sender === 'passenger' ? history.length - 1 : history.length;
      const prior = history.slice(Math.max(0, endIdx - 5), endIdx);
      for (const item of prior) {
        const row = document.createElement('div');
        row.className = `chat-history-item ${item.sender === 'driver' ? 'is-driver' : 'is-passenger'}`;
        const who = document.createElement('span');
        who.className = 'chat-history-who';
        who.textContent = item.sender === 'driver' ? 'SEN:' : `${session.speakerName}:`;
        const msg = document.createElement('span');
        msg.textContent = item.text;
        row.append(who, msg);
        this.chatHistoryEl.appendChild(row);
      }
      this.chatHistoryEl.scrollTop = this.chatHistoryEl.scrollHeight;
      requestAnimationFrame(() => {
        this.chatHistoryEl.scrollTop = this.chatHistoryEl.scrollHeight;
      });
    } else {
      this.chatHistoryEl.classList.add('is-hidden');
    }

    this.choicesWrap.replaceChildren();

    const isMultiTurn = Boolean(session.allowMultiTurn);
    this.continueBtn.textContent = session.continueLabel ?? (isMultiTurn ? 'YOLA DEVAM' : 'DEVAM');
    this.continueBtn.classList.toggle('is-compact', isMultiTurn && !session.awaitingContinue);

    if (session.awaitingContinue && !isMultiTurn) {
      this.choicesWrap.style.display = 'none';
      this.freeChatForm.style.display = 'none';
      this.continueBtn.style.display = 'inline-flex';
    } else {
      this.choicesWrap.style.display = session.choices.length > 0 ? 'flex' : 'none';
      this.continueBtn.style.display = isMultiTurn ? 'inline-flex' : 'none';
      session.choices.forEach((choice, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'choice-btn';

        const num = document.createElement('span');
        num.className = `choice-num n${Math.min(4, i + 1)}`;
        num.textContent = String(i + 1);

        const lbl = document.createElement('span');
        lbl.textContent = choice.label;

        btn.append(num, lbl);
        btn.addEventListener('click', () => {
          if (this.isSubmittingChoice) return;
          this.isSubmittingChoice = true;
          try {
            sound.playClick();
            session.onSelectChoice?.(choice);
          } finally {
            this.isSubmittingChoice = false;
          }
        });
        this.choicesWrap.appendChild(btn);
      });

      this.freeChatForm.style.display = session.allowFreeChat ? 'flex' : 'none';
      this.freeChatInput.placeholder = isMultiTurn
        ? 'İstediğini yaz, sohbete devam et...'
        : 'Serbest konuş: kendi cevabını yaz...';
      this.micBtn.style.display = isSpeechRecognitionSupported() ? 'flex' : 'none';
    }

    this.root.classList.add('is-open');
    if (opening) {
      this.panel.scrollTop = 0;
      this.choicesWrap.parentElement!.scrollTop = 0;
    }
    this.bindViewportListener();
    this.syncMobileKeyboardOffset();
  }

  close(): void {
    this.freeChatInput.blur();
    this.freeChatInput.value = '';
    this.stopMic();
    this.unbindViewportListener();
    this.currentSession = null;
    this.root.classList.remove('is-open');
  }

  isOpen(): boolean {
    return this.root.classList.contains('is-open');
  }
}
