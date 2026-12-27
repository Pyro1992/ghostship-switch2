#ifdef __SWITCH2__
// Runs before any graphics start: without its data files the game can only quit, so say which one is missing.
#include "SwitchDataCheck.h"

#include <switch.h>

#include <cstdio>
#include <cstdlib>
#include <cstring>

namespace {
enum class FileState { Good, Missing, Damaged };

// The .o2r files are zip archives. A copy cut short on the SD card has lost the directory at its end.
FileState CheckArchive(const char* path) {
    FILE* file = std::fopen(path, "rb");
    if (file == nullptr) {
        return FileState::Missing;
    }
    FileState state = FileState::Damaged;
    char head[4] = {};
    if (std::fread(head, 1, 4, file) == 4 && std::memcmp(head, "PK\x03\x04", 4) == 0 &&
        std::fseek(file, 0, SEEK_END) == 0) {
        static char tail[0x10000 + 22];
        const long size = std::ftell(file);
        const long want = size < (long)sizeof(tail) ? size : (long)sizeof(tail);
        if (std::fseek(file, size - want, SEEK_SET) == 0 && std::fread(tail, 1, want, file) == (size_t)want) {
            for (long i = want - 22; i >= 0; i--) {
                if (std::memcmp(tail + i, "PK\x05\x06", 4) == 0) {
                    state = FileState::Good;
                    break;
                }
            }
        }
    }
    std::fclose(file);
    return state;
}

bool IsGerman() {
    bool german = false;
    u64 code = 0;
    if (R_SUCCEEDED(setInitialize())) {
        if (R_SUCCEEDED(setGetSystemLanguage(&code))) {
            german = std::memcmp(&code, "de", 2) == 0;
        }
        setExit();
    }
    return german;
}
} // namespace

void SwitchCheckDataFiles() {
    const char* name = "sm64.o2r";
    FileState state = CheckArchive("./sm64.o2r");
    const bool rom = state != FileState::Good;
    if (!rom) {
        name = "ghostship.o2r";
        state = CheckArchive("./ghostship.o2r");
        if (state == FileState::Good) {
            return;
        }
    }
    const bool german = IsGerman();
    const bool missing = state == FileState::Missing;

    consoleInit(nullptr);
    padConfigureInput(1, HidNpadStyleSet_NpadStandard);
    PadState pad;
    padInitializeDefault(&pad);

    std::printf("\n\n  Super Mario 64\n\n\n");
    if (german) {
        std::printf("  %s %s.\n\n\n", name, missing ? "fehlt" : "ist beschaedigt oder unvollstaendig");
        if (rom) {
            std::printf("  1. Am PC Ghostship 3.0.0 mit der eigenen US- oder JP-ROM starten.\n"
                        "     Es erstellt die Datei sm64.o2r.\n\n"
                        "  2. Die Datei in diesen Ordner auf der SD-Karte kopieren:\n");
        } else {
            std::printf("  Die Datei aus der ZIP des Releases in diesen Ordner kopieren:\n");
        }
        std::printf("     switch/ghostship-s2/  (neben Ghostship.nro)\n\n"
                    "  Schon kopiert? Dann pruefen, ob sie wirklich auf der SD-Karte liegt.\n\n\n"
                    "  Mit + beenden.\n");
    } else {
        std::printf("  %s is %s.\n\n\n", name, missing ? "missing" : "damaged or incomplete");
        if (rom) {
            std::printf("  1. On a PC, start Ghostship 3.0.0 with your own US or Japanese ROM.\n"
                        "     It creates the file sm64.o2r.\n\n"
                        "  2. Copy the file to this folder on the SD card:\n");
        } else {
            std::printf("  Copy the file from the release zip to this folder:\n");
        }
        std::printf("     switch/ghostship-s2/  (next to Ghostship.nro)\n\n"
                    "  Already copied? Check that it really is on the SD card.\n\n\n"
                    "  Press + to quit.\n");
    }

    while (appletMainLoop()) {
        padUpdate(&pad);
        if (padGetButtonsDown(&pad) & HidNpadButton_Plus) {
            break;
        }
        consoleUpdate(nullptr);
    }
    consoleExit(nullptr);
    std::exit(0);
}
#endif
