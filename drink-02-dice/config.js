/* 良緣大話骰 PS1 Edition — Config */
window.RYOEN_DICE_CONFIG = {
  version: "20270102g",
  dicePerPlayer: 6,
  minPlayers: 2,
  maxPlayers: 6,
  roomsApiBase: "https://ryoen-dice-rooms.imshaus.workers.dev",
  accent: "#FF828C",
  themeColor: "#140717",
  shakeDurationMs: 1150,
  assets: {
    bgCover: "assets/ps1/bg-cover-v4.jpg?v=20270102g",
    bgTable: "assets/ps1/bg-table.png",
    cupClosed: "assets/ps1/cup-closed.png",
    cupOpen: "assets/ps1/cup-open.png",
    neonHeart: "assets/ps1/neon-heart.png",
    propsGlassChips: "assets/ps1/props-glass-chips.png",
    com: {
      neutral: "assets/ps1/com-neutral.png",
      smirk: "assets/ps1/com-smirk.png",
      shock: "assets/ps1/com-shock.png",
    },
    dice: [
      "assets/ps1/die-1.png",
      "assets/ps1/die-2.png",
      "assets/ps1/die-3.png",
      "assets/ps1/die-4.png",
      "assets/ps1/die-5.png",
      "assets/ps1/die-6.png",
    ],
    buttons: {
      roll: "assets/ps1/btn-roll.png",
      open: "assets/ps1/btn-open.png",
      oneP: "assets/ps1/btn-1p.png",
      mp: "assets/ps1/btn-mp.png",
    },
    icons: {
      home: "assets/ps1/ico-home.png",
      rules: "assets/ps1/ico-rules.png",
      reset: "assets/ps1/ico-reset.png",
      sound: "assets/ps1/ico-sound.png",
      lang: "assets/ps1/ico-lang.png",
    },
    audio: {
      shakeM4a: "assets/ps1/dice-shake.m4a",
      shakeMp3: "assets/ps1/dice-shake.mp3",
    },
  },
};
