// The script of every page. Each part looks for its own elements and does nothing on pages without them.
import {initSearch} from './search.js';
import {initMenu} from './menu.js';
import {initSound} from './sound-button.js';
import {initDemos} from './demo.js';
import {initLevelList} from './level-list.js';
import {initLevel} from './level.js';

initSearch();
initMenu();
initSound();
initDemos();
initLevelList();
initLevel();
