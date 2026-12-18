# Standalone build with JDK 17 and stock Android SDK tools, no Gradle download.
param(
    [string]$Jdk=$env:JAVA_HOME,
    [string]$BuildTools="$env:ANDROID_HOME/build-tools/36.0.0",
    [string]$Platform="$env:ANDROID_HOME/platforms/android-36"
)
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot/../..").Path
$work=Join-Path $root ('dist/android-'+[guid]::NewGuid().ToString('N'))
$keys=Join-Path $root '.signing/android'
$jar=Join-Path $Platform 'android.jar'
function Invoke-AtlasBuild($Exe,[string[]]$Options){
    & $Exe @Options
    if($LASTEXITCODE){throw "$Exe failed ($LASTEXITCODE)"}
}
foreach($dir in "$work/assets","$work/classes","$work/dex",$keys){
    [void](New-Item -Path $dir -ItemType Directory -Force)
}
Copy-Item "$root/web" "$work/assets" -Recurse
Copy-Item "$PSScriptRoot/res" "$work/res" -Recurse
Copy-Item "$root/notices" "$work/assets" -Recurse
Copy-Item "$root/THIRD_PARTY.md" "$work/assets"
if(Get-ChildItem "$work/assets" -File -Recurse |Where-Object Name -Match '\.atlas$|\.log$|recent-files\.json|^startup\.txt$'){throw 'Unexpected private files'}
Invoke-AtlasBuild "$BuildTools/aapt2.exe" @('compile','--dir',"$work/res",'-o',"$work/res.zip")
Invoke-AtlasBuild "$BuildTools/aapt2.exe" @('link','-I',$jar,'--manifest',"$PSScriptRoot/AndroidManifest.xml",'-o',"$work/base.apk","$work/res.zip")
Invoke-AtlasBuild "$Jdk/bin/javac.exe" @('-encoding','UTF-8','-source','8','-target','8','-bootclasspath',$jar,'-classpath',"$BuildTools/core-lambda-stubs.jar",'-d',"$work/classes","$PSScriptRoot/MainActivity.java")
Invoke-AtlasBuild "$Jdk/bin/jar.exe" @('cf',"$work/classes.jar",'-C',"$work/classes",'.')
Invoke-AtlasBuild "$Jdk/bin/java.exe" @('-cp',"$BuildTools/lib/d8.jar",'com.android.tools.r8.D8','--min-api','26','--lib',$jar,'--output',"$work/dex","$work/classes.jar")
# jar normalizes Windows separators inside nested assets, required by AssetManager.
Invoke-AtlasBuild "$Jdk/bin/jar.exe" @('uf',"$work/base.apk",'-C',"$work/dex",'classes.dex','-C',$work,'assets')
Invoke-AtlasBuild "$BuildTools/zipalign.exe" @('-P','16','-f','4',"$work/base.apk","$work/aligned.apk")
$store="$keys/atlas-upload.p12"
$pass="$keys/upload-password.txt"
if(!(Test-Path $store)){
    [IO.File]::WriteAllText($pass,[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)))
    Invoke-AtlasBuild "$Jdk/bin/keytool.exe" @('-genkeypair','-keystore',$store,'-storetype','PKCS12','-storepass:file',$pass,'-dname','CN=Atlas Workshop Android','-alias','atlas','-keyalg','RSA','-keysize','3072','-validity','3650')
}
$version=([xml](Get-Content "$root/desktop/AtlasWorkshop.csproj" -Raw)).Project.PropertyGroup.Version
if(!(Select-String -LiteralPath "$PSScriptRoot/AndroidManifest.xml" -SimpleMatch ('android:versionName="'+$version+'"'))){throw 'Check the Android version'}
$out="$root/dist/AtlasWorkshop-v$version-Android.apk"
Invoke-AtlasBuild "$Jdk/bin/java.exe" @('-jar',"$BuildTools/lib/apksigner.jar",'sign','--ks',$store,'--ks-pass',"file:$pass",'--out',$out,"$work/aligned.apk")
Invoke-AtlasBuild "$Jdk/bin/java.exe" @('-jar',"$BuildTools/lib/apksigner.jar",'verify','--verbose','--print-certs',$out)
Invoke-AtlasBuild "$BuildTools/zipalign.exe" @('-c','-P','16','4',$out)
$archive=[IO.Compression.ZipFile]::OpenRead($out)
try {
    if(!$archive.GetEntry('assets/web/index.html') -or !$archive.GetEntry('classes.dex')){throw 'Missing Android entry point'}
    if($archive.Entries.FullName -match '\\'){throw 'Invalid Android asset separator'}
    foreach($file in Get-ChildItem "$work/assets" -Recurse -File){
        $name=[IO.Path]::GetRelativePath($work,$file.FullName).Replace('\','/')
        $stream=$archive.GetEntry($name).Open()
        try{
            if((Get-FileHash -InputStream $stream).Hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash){throw "Asset mismatch: $name"}
        }finally{$stream.Dispose()}
    }
}finally{$archive.Dispose()}
Get-FileHash $out
