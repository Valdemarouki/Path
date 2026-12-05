import {packager} from '@electron/packager';
import {readFileSync} from 'node:fs';
import {resolve, join} from 'node:path';

const work = resolve(process.argv[2]);
const {version} = JSON.parse(readFileSync(join(work,'package.json'),'utf8'));
await packager({
  dir:work, out:join(work,'out'), arch:process.arch, platform:'darwin',
  name:'Path', appBundleId:'com.pathyourday.path.desktop',
  appVersion:version.split('-')[0], buildVersion:version.replace(/\.0-rc\./,'.'),
  electronVersion:'45.1.0', electronZipDir:work, prebuiltAsar:join(work,'app.asar'),
  appCategoryType:'public.app-category.productivity', icon:join(work,'Path.icns'),
  osxSign:{identity:'-', identityValidation:false, preAutoEntitlements:false,
    optionsForFile:()=>({hardenedRuntime:false,timestamp:'none'})}
});
