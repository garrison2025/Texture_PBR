# Actual Unity and Unreal acceptance (one-time, no production dependency)

Do not use these scripts against any real project. They require properly activated local editors and a graphics device. They do not activate licenses, do not install packages, do not modify existing site deployment, and do not claim engine PASS just because the fixture workflow passes.

1. From repository root, Node 22+: `node scripts/engine-target-fixtures.mjs`. The output contains exact exported PNGs and ZIPs for brick and oxidized metal, for Standard/URP/HDRP/Unreal. Or use the one-time workflow artifact.
2. Unity 6: activate Unity Personal through Hub if eligible. Create three NEW projects using 3D Built-In, Universal 3D, High Definition 3D templates. Set Linear color space and confirm the template renders correctly. Copy `unity/TexturePbrAcceptance.cs` into each project's Assets/Editor. Close the editor. Run from PowerShell for each:
```powershell
& "C:\Program Files\Unity\Hub\Editor\<installed-version>\Editor\Unity.exe" -batchmode -projectPath "D:\DisposableUnityProject" -executeMethod TexturePbrAcceptance.Run -texturePbrTarget unity-standard -texturePbrFixtures "D:\Texture_PBR\engine-target-fixtures" -texturePbrOutput "D:\Texture_PBR\engine-results\unity-standard" -logFile "D:\Texture_PBR\unity-standard.log"
```
Use unity-urp or unity-hdrp for the other projects. No -nographics; this is an actual graphics test. Each script imports PNGs, checks texture settings, checks packed channels, creates native shader material, renders sphere/quad under two lights and without normal. Script is not verified against an installed Unity runtime in this repository's hosted runner; editor/package API differences and GPU capability may require adjustments. Review images for normal direction, roughness and metal response. Height displacement is intentionally a separate slot.
3. Unreal 5.x: install via Epic launcher, create a NEW blank desktop project, enable Python Editor Script Plugin, restart with the environment variables below in PowerShell:
```powershell
$env:TEXTURE_PBR_FIXTURES = "D:\Texture_PBR\engine-target-fixtures"
$env:TEXTURE_PBR_OUTPUT = "D:\Texture_PBR\engine-results\unreal"
& "C:\Program Files\Epic Games\UE_5.x\Engine\Binaries\Win64\UnrealEditor.exe" "D:\DisposableUE\DisposableUE.uproject"
```
In editor, File > Execute Python Script, choose engine-tests/unreal/texture_pbr_acceptance.py. This imports seven texture files, sets sRGB/compression and DirectX green flip, creates native material links and a disposable level with sphere/plane and two light captures. The API is version-specific and has not yet been tested in a licensed Unreal Editor. Inspect materials and captures before declaring acceptance.
4. Return JSON reports, screenshots, editor logs and exact engine versions. A fixture-only PASS does not certify real-engine import. Per the user-approved 2026-12-02 amendment, actual editor import is P1 non-blocking; P0 export verification remains mandatory. Do not publish personal license files or credentials.
