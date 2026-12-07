import { CareerMode, DialogueSession } from '../types/game';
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

    // Side-by-side 64x64 Pixel-Art Caricature Portraits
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
      const val = this.freeChatInput.value.trim();
      if (!val || !this.currentSession?.onFreeMessage) return;
      sound.playClick();
      this.freeChatInput.value = '';
      this.currentSession.onFreeMessage(val);
    });

    this.continueBtn = document.createElement('button');
    this.continueBtn.type = 'button';
    this.continueBtn.className = 'comic-btn comic-btn--yellow continue-big-btn';
    this.continueBtn.textContent = 'DEVAM';
    this.continueBtn.addEventListener('click', () => {
      sound.playClick();
      this.stopMic();
      this.currentSession?.onContinue?.();
    });

    inner.append(
      this.tensionBox,
      portraitsRow,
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

  open(session: DialogueSession, career: CareerMode, driverPortraitId?: string): void {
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

    this.driverPortraitEl.innerHTML = renderComicPortraitHtml(
      getDriverPortrait(this.currentCareer, driverPortraitId),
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

    this.choicesWrap.replaceChildren();

    if (session.awaitingContinue) {
      this.choicesWrap.style.display = 'none';
      this.freeChatForm.style.display = 'none';
      this.continueBtn.style.display = 'inline-flex';
    } else {
      this.choicesWrap.style.display = 'flex';
      this.continueBtn.style.display = 'none';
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
          sound.playClick();
          session.onSelectChoice?.(choice);
        });
        this.choicesWrap.appendChild(btn);
      });

      this.freeChatForm.style.display = session.allowFreeChat ? 'flex' : 'none';
      this.micBtn.style.display = isSpeechRecognitionSupported() ? 'flex' : 'none';
    }

    this.root.classList.add('is-open');
  }

  close(): void {
    this.stopMic();
    this.currentSession = null;
    this.root.classList.remove('is-open');
  }

  isOpen(): boolean {
    return this.root.classList.contains('is-open');
  }
}
