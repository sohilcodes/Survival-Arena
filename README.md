# SURVIVAL ARENA

3D third-person survival shooter (Three.js / WebGL). Same code for the browser and the Android APK.

## Khelne ke liye
`www/index.html` ko Chrome mein double-click karke kholo. Koi install ya server nahi chahiye.
Website host karni ho to sirf `www/` folder upload karo (Vercel, Netlify, koi bhi static host).

| | Touch | Desktop |
|---|---|---|
| Move | left joystick | WASD |
| Look | screen drag (FIRE button se bhi) | mouse |
| Fire / Aim | FIRE / AIM | left / right click |
| Jump, Reload, Swap, Pause | buttons | Space, R, Q, P |

## APK — bina terminal (GitHub se)
1. GitHub par nayi repository banao aur is folder ki saari files upload karo (`.github` folder bhi; woh hidden hota hai).
2. **Actions** tab → **Build APK** → **Run workflow**.
3. Build poora hone par run ke neeche **survival-arena-apk** download karo, zip kholo, `app-debug.apk` phone mein install karo.

## APK — apne PC par
Chahiye: Node 22+, JDK 21, Android Studio (Android SDK).

    npm install
    npm run android:add     # sirf pehli baar
    npm run android:apk     # Windows: cd android && gradlew.bat assembleDebug

Output: `android/app/build/outputs/apk/debug/app-debug.apk`

Play Store ke liye signed AAB chahiye: Android Studio → Build → Generate Signed App Bundle.
Publish se pehle `capacitor.config.json` mein `appId` aur app icon badal lo.

## Code badalne ke baad
`npm run build` (source `src/` se `www/js/` banata hai). `www/js/` ko haath se edit mat karo.

    src/data.js        weapons, enemies, missions, prices (balance yahan)
    src/game.js        player, shooting, enemy AI, waves, pickups
    src/world.js       3 maps, collision, pathfinding
    src/characters.js  3D soldiers aur animation
    src/effects.js     pooled particles, tracers, explosions
    src/ui.js          saari screens aur HUD
    src/audio.js, input.js, save.js, renderer.js, preview.js
    assets/, audio/    textures, fonts, sounds (tools/make_assets.py se bane)

Fonts: Orbitron aur Rajdhani (SIL Open Font License). Three.js: MIT.
Textures aur audio is project ke liye generate kiye gaye hain.
