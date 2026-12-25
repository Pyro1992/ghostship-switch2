#!/bin/bash
# Builds Ghostship.nro for Switch 2 (OpenGL through Zink/NVK).
#
#   DEVKITPRO=/opt/devkitpro switch2/build.sh
#
# Needs: ounce-devkit 20261114 or newer (libounce and its Switch 2 portlibs with EGL/OpenGL), the devkitPro
# portlibs switch-sdl2, switch-glad, switch-zlib, switch-bzip2 and switch-mbedtls, plus git, CMake, Ninja, Python 3.
set -euo pipefail
export DEVKITPRO=${DEVKITPRO:-/opt/devkitpro}
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
out=${1:-$root/build-switch2}
lus=$out/libultraship-src
# headers and library of switch-glad, if they are not in $DEVKITPRO/portlibs/switch
glad=${GLAD_PREFIX:-$DEVKITPRO/portlibs/switch}

mkdir -p "$out"
if [[ ! -d $lus ]]; then
    "$root/tools/switch/prepare-libultraship.sh" "$lus" opengl
    git -C "$lus" apply --index "$root/switch2/patches/libultraship-switch2.patch"
fi

# No local folder names in the program.
map="-ffile-prefix-map=$lus=libultraship -ffile-prefix-map=$out=build -ffile-prefix-map=$root=ghostship -ffile-prefix-map=$DEVKITPRO=devkitpro"
export CFLAGS="$map -include strings.h -I$glad/include" CXXFLAGS="$map -I$glad/include" LDFLAGS="-L$glad/lib"
[[ -f $out/build.ninja ]] || cmake -S "$root" -B "$out" -G Ninja \
    -DCMAKE_TOOLCHAIN_FILE="$root/switch2/cmake/Switch2.cmake" -DCMAKE_BUILD_TYPE=Release \
    -DCMAKE_POLICY_VERSION_MINIMUM=3.5 -DGHOSTSHIP_SWITCH_DEKO3D=OFF \
    -DGHOSTSHIP_SWITCH_LIBULTRASHIP_SOURCE_DIR="$lus"
cmake --build "$out" --target Ghostship_nro
python3 "$root/switch2/check_nro.py" "$out/Ghostship.nro"
