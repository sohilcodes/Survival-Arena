// Locks the APK to landscape and makes it full screen (immersive). Safe to run repeatedly.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const manifest = 'android/app/src/main/AndroidManifest.xml';
let xml = readFileSync(manifest, 'utf8');
if (!xml.includes('screenOrientation')) xml = xml.replace('<activity', '<activity\n            android:screenOrientation="sensorLandscape"');
writeFileSync(manifest, xml);

const find = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? find(join(dir, e.name)) : [join(dir, e.name)]);
const activity = find('android/app/src/main/java').find(f => f.endsWith('MainActivity.java'));
const pkg = readFileSync(activity, 'utf8').match(/package [\w.]+;/)[0];
writeFileSync(activity, `${pkg}

import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (!hasFocus) return;
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }
}
`);
console.log('Android project patched: landscape + immersive full screen');
