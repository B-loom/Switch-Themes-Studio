// Définitions issues de SwitchThemeInjector (PatchTemplate.cs / SwitchThemesCommon.cs / layouts officiels).
// x,y,w,h = rectangle d'APERÇU approximatif (px, 1280x720). Les noms de fichiers/panneaux sont réels.
export const NX_VERSION = 17;
const P = (key, file, pane, label, x, y, w, h, draw) => ({ key, file: 'blyt/' + file + '.bflyt', pane, label, x, y, w, h, draw, nopv: draw == null });

export const TARGETS = {
  home: { label: 'Home Menu', szs: 'ResidentMenu.szs', common: true, panes: [
    { ...P('acc0', 'RdtBase', 'L_BtnAccount_00', 'Profil 1', 30, 26, 58, 58, 'acc'), bx: -284, by: 13, approx: true },
    { ...P('acc1', 'RdtBase', 'L_BtnAccount_01', 'Profil 2', 100, 26, 58, 58, 'acc'), bx: -214, by: 13, approx: true },
    { ...P('hud', 'RdtBase', 'L_Hud', 'Heure / Wi-Fi / batterie', 980, 32, 250, 40, 'hud'), bx: 578, by: 308, ax: 0.952, approx: true },
    P('games', 'RdtBase', 'N_GameRoot', 'Rangée des jeux', 0, 160, 1280, 310, 'games'),
    P('system', 'RdtBase', 'N_System', "Barre d'applets (groupe entier)"), P('mypage', 'RdtBase', 'N_MyPage', 'Groupe des profils'),
    P('game', 'RdtBase', 'N_Game', 'Conteneur des jeux'), P('scroll', 'RdtBase', 'N_ScrollWindow', 'Fenêtre de défilement'),
    P('flc', 'RdtBase', 'L_BtnFlc', 'Bouton L_BtnFlc'), P('blank', 'RdtBase', 'T_Blank', 'Texte T_Blank'),
    P('time', 'Hud', 'N_Time', 'Heure (Hud)'), P('gicon', 'RdtBtnIconGame', 'RootPane', 'Icône de jeu (modèle)'),
    P('gfocus', 'RdtBtnIconGame', 'N_BtnFocusKey', 'Cadre de sélection du jeu'), P('cur', 'Cursor3', 'P_Main', 'Curseur (P_Main)'), P('curg', 'Cursor3', 'P_Grow', 'Curseur halo (P_Grow)'),
  ] },
  lock: { label: 'Écran de verrouillage', szs: 'Entrance.szs', panes: [
    { ...P('resume', 'EntMain', 'L_BtnResume', 'Bouton HOME (Continuer)', 719, 106, 184, 168, 'resume'), bx: -8, by: 434, approx: true },
    P('lnews', 'EntMain', 'N_News', "Tuiles d'actualités", 55, 51, 315, 520, 'lnews'), P('lntf', 'EntMain', 'L_BtnNtf', 'Bouton « À la une »', 95, 612, 240, 54, 'lune'),
    P('cnthud', 'EntMain', 'N_CntHud', 'HUD (N_CntHud)'), P('lhud', 'EntMain', 'L_Hud', 'Heure / batterie (L_Hud)'), P('lhome', 'EntMain', 'N_Home', 'Groupe HOME (N_Home)'),
  ] },
  apps: { label: 'Toutes les applications', szs: 'Flaunch.szs', panes: [] },
  set: { label: 'Paramètres', szs: 'Set.szs', panes: [] },
  news: { label: 'Actualités', szs: 'Notification.szs', panes: [] },
  user: { label: 'Profil utilisateur', szs: 'MyPage.szs', common: true, panes: [] },
  common: { label: 'Interfaces communes', szs: 'common.szs', jsonOnly: true, panes: [] },
  psl: { label: 'Autres (sélection du joueur)', szs: 'Psl.szs', common: true, panes: [] },
};
export const PARTS = Object.keys(TARGETS).filter(k => !TARGETS[k].jsonOnly);

// Icônes remplaçables (TextureReplacement) : nom nxtheme, panneau, taille, firmware minimal.
export const ICONS = {
  home: [['nso', 'Nintendo Switch Online', 'RdtBtnLR', 'P_LR_00', 11], ['news', 'Actualités', 'RdtBtnNtf', 'P_PictNtf_00'], ['shop', 'eShop', 'RdtBtnShop', 'P_Pict'],
    ['album', 'Album', 'RdtBtnPvr', 'P_Pict_00'], ['card', 'Cartes de jeu virtuelles', 'RdtBtnVgc', 'P_Pict_00', 20], ['share', 'GameShare', 'RdtBtnSplay', 'P_Pict_00', 20],
    ['controller', 'Manettes', 'RdtBtnCtrl', 'P_Form'], ['settings', 'Paramètres', 'RdtBtnSet', 'P_Pict'], ['power', 'Veille', 'RdtBtnPow', 'P_Pict_00']]
    .map(([name, label, f, pane, fw = 0]) => ({ name, label, file: 'blyt/' + f + '.bflyt', pane, w: 64, h: 56, fw })),
  lock: [{ name: 'lock', label: 'Icône HOME du verrouillage', file: 'blyt/EntBtnResumeSystemApplet.bflyt', pane: 'P_PictHome', w: 184, h: 168, fw: 0 }],
};
export const iconsFor = (t, fw) => (ICONS[t] || []).filter(i => +fw >= i.fw);
export const FIRMWARES = ['9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21'];
export const SYS_DEF = Object.freeze({ dx: 0, dy: 0, sx: 1, sy: 1, rot: 0, vis: true, lock: false, bx: 0, by: 0, bok: false, color: '' });
const AP_PANE = { nso: 'L_BtnLR', news: 'L_BtnNoti', shop: 'L_BtnShop', album: 'L_BtnPvr', card: 'L_BtnVgc', share: 'L_BtnSplay', controller: 'L_BtnCtrl', settings: 'L_BtnSet', power: 'L_BtnPow' };
// Un panneau par bouton d'applet (noms relevés dans les layouts publics) ; position d'aperçu selon le firmware.
export const appletDefs = fw => { const l = iconsFor('home', fw), x0 = 640 - (l.length * 112 - 24) / 2; return l.map((ic, i) => ({ key: 'ap_' + ic.name, file: 'blyt/RdtBase.bflyt', pane: AP_PANE[ic.name], label: 'Bouton ' + ic.label, x: x0 + i * 112, y: 507, w: 88, h: 88, draw: 'ap', ap: ic.name, bx: x0 + i * 112 + 44 - 640 - 12, by: 18, approx: true })); };
export const paneDefs = (t, tabState, fw = 99) => [...TARGETS[t].panes, ...(t === 'home' ? appletDefs(fw) : []), ...(tabState.custom || []).map(c => ({ key: 'c:' + c.file + ':' + c.pane, file: c.file, pane: c.pane, label: c.pane, nopv: c.w == null, custom: true, known: !!c.known, x: c.x, y: c.y, w: c.w, h: c.h, bx: c.bx, by: c.by, draw: c.w == null ? undefined : 'wire' }))];
