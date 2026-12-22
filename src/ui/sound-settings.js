// The volume sliders, and the switch for spoken dialogue: in the Esc menu's Settings, or in the help line in the themes
// without one. src/audio/sound.js remembers them in this browser.

// `voice`: src/audio/voice.js, or null in the themes without it.
export function addSoundSettings(container, snd, voice) {
  if (!container || container.querySelector('.snd-ctl')) return;
  container.insertAdjacentHTML('beforeend', settingsHtml(snd, voice));
  for (const slider of container.querySelectorAll('.snd-ctl input[type=range]')) {
    slider.addEventListener('input', () => {
      snd.unlock();
      const volume = slider.value / 100;
      if (slider.dataset.k === 'voice') voice?.setVolume(volume);
      else snd.setVolume(slider.dataset.k, volume);
    });
  }
  const voiceSwitch = container.querySelector('.snd-ctl input[data-voices]');
  voiceSwitch?.addEventListener('change', () => voice?.setOn(voiceSwitch.checked));
}

function settingsHtml(snd, voice) {
  const { fx, music } = snd.vol;
  const sound = `<em>· Effects</em>${sliderHtml('fx', fx)}<em>Music</em>${sliderHtml('music', music)}`;
  return `<span class="snd-ctl">${sound}${voice ? voiceHtml(snd, voice) : ''}</span>`;
}

function voiceHtml(snd, voice) {
  const checkbox = `<input type="checkbox" data-voices ${voice.on ? 'checked' : ''}>`;
  return `<em><label class="vo-on">${checkbox} Voices</label></em>${sliderHtml('voice', snd.vol.voice)}`;
}

function sliderHtml(kind, volume) {
  return `<input type="range" min="0" max="100" data-k="${kind}" value="${Math.round(volume * 100)}">`;
}
