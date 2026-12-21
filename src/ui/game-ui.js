// The in-game interface: the windows, the bottom bar, tooltips, dragging. Its parts are in game-ui/. It never changes
// the game's state itself: every action is a request to the server.
import { VENDORS } from '../../shared/world.js';
import { setUpBuffs } from './game-ui/buffs.js';
import { setUpCharacterWindow } from './game-ui/character-window.js';
import { setUpClickMenu } from './game-ui/click-menu.js';
import { setUpDrag } from './game-ui/drag.js';
import { setUpFigure } from './game-ui/figure.js';
import { tradeResult } from './game-ui/gem-trader.js';
import { flash, setUpHotbar, tickBar } from './game-ui/hotbar.js';
import { setTownPortal, setUpHud, togglePvp, winded } from './game-ui/hud.js';
import { setMarket } from './game-ui/market-window.js';
import { setUpStoneAim } from './game-ui/stone-aim.js';
import { isDark } from './game-ui/theme.js';
import { hideTip, placeTip, setUpTips, showItemTip } from './game-ui/tips.js';
import { connectGame, setUpUiState, settingsBox, uiState } from './game-ui/ui-state.js';
import {
  forgeResult,
  lookAnswered,
  lookDone,
  rerollResult,
  salvageResult,
  setRanking,
  update,
} from './game-ui/updates.js';
import { openVendor } from './game-ui/vendor.js';
import { setTarget, setVitals } from './game-ui/vitals.js';
import { close, closeAll, setUpWindows, toggle } from './game-ui/windows.js';

export { icon } from './game-ui/icons.js';

const VENDOR_REACH = 1.2; // m from where was clicked

// `game`: { send, getMe, getSocial } (src/main.js). Built once; what it returns is how the game drives the interface.
export function createGameUI(game) {
  build(game);
  return {
    state: uiState,
    settingsEl: settingsBox,
    newHud: isDark,
    update,
    tickBar,
    setVitals,
    setTarget,
    setTownPortal,
    winded,
    flash,
    toggle,
    togglePvp,
    isOpen,
    closeAll,
    openVendor,
    vendorAt,
    setMarket,
    closeMarket: () => close('w-market'),
    hideTip,
    showItemTip,
    placeTip,
    forgeResult,
    rerollResult,
    salvageResult,
    tradeResult,
    lookAnswered,
    lookDone,
    setRanking,
  };
}

// in this order, as later parts build on earlier ones
function build(game) {
  connectGame(game);
  setUpUiState();
  setUpTips();
  setUpClickMenu();
  setUpStoneAim();
  setUpWindows();
  setUpHud();
  setUpHotbar();
  setUpDrag();
  setUpFigure();
  setUpCharacterWindow();
  setUpBuffs();
}

const isOpen = () => Object.values(uiState.open).some(Boolean) || !!uiState.vendor;

const vendorAt = (x, z) => VENDORS.find(vendor => Math.hypot(vendor.x - x, vendor.z - z) < VENDOR_REACH);
