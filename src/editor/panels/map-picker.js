// The picker in the top bar: the town map, one of the dungeons, or a new one.
const TOWN = '<option value="town">Town &amp; wilds</option>';
const NEW = '<option value="+cave">+ New cave dungeon</option><option value="+ice">+ New ice dungeon</option>';

export function createMapPicker(editor) {
  const { dungeons } = editor;
  const select = document.querySelector('#mapsel');

  const picker = {
    showChosen() {
      select.value = editor.mode === 'town' ? 'town' : dungeons.key;
    },
    // Dungeons can be added, taken back and renamed.
    update() {
      const options = dungeons.file.dungeons.map(({ key, name }) => `<option value="${key}">${name}</option>`);
      select.innerHTML = TOWN + options.join('') + NEW;
      picker.showChosen();
    },
  };

  select.onchange = () => {
    const { value } = select;
    if (value === 'town') {
      editor.setMode('town');
    } else if (value.startsWith('+')) {
      const { key } = dungeons.newDungeon(value.slice(1));
      picker.update();
      editor.setMode('dungeon', key);
    } else {
      editor.setMode('dungeon', value);
    }
  };
  return picker;
}
