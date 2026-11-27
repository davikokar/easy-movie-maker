// Schema version 1, every entity and optional field. The preset and font IDs are guesses: an ID the app does not
// know loads as an unknown preset, which is allowed.
export const v1EveryField = String.raw`{
  "schemaVersion": 1,
  "assets": {
    "audio-song": {
      "fileName": "song.mp3",
      "fingerprint": "fp1-5123456-d4e5f6a7d4e5f6a7d4e5f6a7d4e5f6a7d4e5f6a7d4e5f6a7d4e5f6a7d4e5f6a7",
      "id": "audio-song",
      "kind": "audio",
      "locations": {
        "linux": "/home/anna/Music/song.mp3"
      },
      "metadata": {
        "channels": 2,
        "codec": "mp3",
        "duration": 30000000,
        "mimeType": "audio/mpeg",
        "sampleRate": 44100
      }
    },
    "audio-voice": {
      "fileName": "voice.m4a",
      "fingerprint": "fp1-812345-f6a7b8c9f6a7b8c9f6a7b8c9f6a7b8c9f6a7b8c9f6a7b8c9f6a7b8c9f6a7b8c9",
      "id": "audio-voice",
      "kind": "audio",
      "locations": {
        "android": "media/voice.m4a"
      },
      "metadata": {
        "channels": 1,
        "codec": "mp4a.40.2",
        "duration": 8000000,
        "mimeType": "audio/mp4",
        "sampleRate": 48000
      }
    },
    "photo-all": {
      "fileName": "beach.jpg",
      "fingerprint": "fp1-2345678-a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4",
      "id": "photo-all",
      "kind": "photo",
      "locations": {
        "android": "media/fp1-2345678-a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4.jpg",
        "linux": "/home/anna/Pictures/Holiday/beach.jpg",
        "macos": "/Users/anna/Pictures/Holiday/beach.jpg",
        "windows": "C:\\Users\\Anna\\Pictures\\Holiday\\beach.jpg"
      },
      "metadata": {
        "height": 3024,
        "mimeType": "image/jpeg",
        "orientation": 6,
        "width": 4032
      }
    },
    "video-audio": {
      "fileName": "waves.mp4",
      "fingerprint": "fp1-48230012-c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6",
      "id": "video-audio",
      "kind": "video",
      "locations": {
        "android": "media/waves.mp4",
        "windows": "D:\\Clips\\waves.mp4"
      },
      "metadata": {
        "audio": {
          "channels": 2,
          "codec": "mp4a.40.2",
          "sampleRate": 48000
        },
        "duration": 12000000,
        "frameRate": {
          "den": 1001,
          "num": 30000
        },
        "height": 1080,
        "mimeType": "video/mp4",
        "rotation": 90,
        "videoCodec": "avc1.64001f",
        "width": 1920
      }
    },
    "video-silent": {
      "fileName": "drone.mov",
      "fingerprint": "fp1-9100200-e5f6a7b8e5f6a7b8e5f6a7b8e5f6a7b8e5f6a7b8e5f6a7b8e5f6a7b8e5f6a7b8",
      "id": "video-silent",
      "kind": "video",
      "locations": {
        "macos": "/Users/anna/Movies/drone.mov"
      },
      "metadata": {
        "duration": 5000000,
        "height": 2160,
        "mimeType": "video/quicktime",
        "rotation": 0,
        "videoCodec": "hvc1.1.6.L153.B0",
        "width": 3840
      }
    }
  },
  "canvas": {
    "aspect": {
      "h": 3,
      "w": 4
    },
    "background": "white"
  },
  "captions": [
    {
      "anchorClipId": "clip-photo",
      "duration": 2000000,
      "id": "caption-1",
      "offset": 1000000,
      "text": {
        "align": "center",
        "bold": false,
        "box": {
          "height": 0.2,
          "width": 0.7,
          "x": 0.15,
          "y": 0.4
        },
        "color": "#ffffff",
        "content": "Line one\nLine two\u2028and a smiley \ud83d\ude00",
        "entry": {
          "id": "text.fade-in@1"
        },
        "fontId": "sans-regular",
        "italic": false,
        "size": 0.08
      }
    },
    {
      "anchorClipId": "clip-video",
      "duration": 1000000,
      "id": "caption-2",
      "offset": 4999999,
      "text": {
        "align": "center",
        "bold": false,
        "box": {
          "height": 0.2,
          "width": 0.7,
          "x": 0.15,
          "y": 0.4
        },
        "color": "#ffffff",
        "content": "",
        "fontId": "sans-regular",
        "italic": false,
        "size": 0.08
      }
    },
    {
      "anchorClipId": "clip-text",
      "duration": 2000000,
      "id": "caption-3",
      "offset": 0,
      "text": {
        "align": "center",
        "bold": false,
        "box": {
          "height": 0.2,
          "width": 0.7,
          "x": 0.15,
          "y": 0.4
        },
        "color": "#ffffff",
        "content": "Caption with a \"quote\" and a back\\slash",
        "fontId": "sans-regular",
        "italic": false,
        "size": 0.08
      }
    }
  ],
  "defaultFit": "fill",
  "ducking": {
    "amount": 0.4,
    "enabled": true
  },
  "id": "project-every-field",
  "music": [
    {
      "clips": [
        {
          "assetId": "audio-song",
          "fadeIn": 1000000,
          "fadeOut": 2000000,
          "id": "music-clip-a1",
          "in": 5000000,
          "out": 15000000,
          "start": 0,
          "volume": 0.8
        },
        {
          "assetId": "audio-song",
          "fadeIn": 0,
          "fadeOut": 0,
          "id": "music-clip-a2",
          "in": 0,
          "out": 4000000,
          "start": 10000000,
          "volume": 2
        }
      ],
      "id": "music-a",
      "volume": 1
    },
    {
      "clips": [
        {
          "assetId": "audio-song",
          "fadeIn": 0,
          "fadeOut": 0,
          "id": "music-clip-b1",
          "in": 0,
          "out": 6000000,
          "start": 2000000,
          "volume": 1
        }
      ],
      "id": "music-b",
      "volume": 0.8
    }
  ],
  "name": "Every field",
  "narration": {
    "clips": [
      {
        "anchorClipId": "clip-video",
        "assetId": "audio-voice",
        "fadeIn": 200000,
        "fadeOut": 300000,
        "id": "narration-1",
        "in": 0,
        "offset": 1000000,
        "out": 3000000,
        "volume": 1
      }
    ],
    "volume": 1.2
  },
  "sequence": [
    {
      "assetId": "photo-all",
      "duration": 4000000,
      "effects": [
        {
          "id": "effect.sepia@1"
        },
        {
          "id": "effect.blur@2",
          "params": {
            "animated": false,
            "edges": "clamp",
            "radius": 4.5
          }
        }
      ],
      "entryFade": {
        "id": "fade.from-black@1"
      },
      "exitFade": {
        "id": "fade.to-white@1",
        "params": {
          "speed": 2
        }
      },
      "fit": "fill",
      "id": "clip-photo",
      "kind": "photo",
      "panZoom": {
        "end": {
          "height": 0.8,
          "width": 0.8,
          "x": 0.2,
          "y": 0.1
        },
        "presetId": "panzoom.pan-left@1",
        "start": {
          "height": 0.8,
          "width": 0.8,
          "x": 0,
          "y": 0.1
        }
      },
      "rotation": 270,
      "transitionIn": {
        "duration": 600000,
        "id": "transition.fade-black@1"
      }
    },
    {
      "assetId": "video-audio",
      "audioEnabled": true,
      "audioFadeIn": "slow",
      "audioFadeOut": "fast",
      "effects": [],
      "fit": "fit",
      "id": "clip-video",
      "in": 2000000,
      "kind": "video",
      "out": 12000000,
      "pitch": "shift",
      "rotation": 90,
      "speed": 2,
      "stabilization": {
        "enabled": true,
        "strength": 0.5
      },
      "transitionIn": {
        "duration": 800000,
        "id": "transition.future.swirl@3",
        "params": {
          "mode": "double",
          "reverse": true,
          "turns": 2.5
        }
      },
      "volume": 1.5
    },
    {
      "assetId": "video-silent",
      "audioEnabled": false,
      "audioFadeIn": "none",
      "audioFadeOut": "medium",
      "effects": [
        {
          "id": "effect.vignette@1",
          "params": {
            "strength": 0.3
          }
        }
      ],
      "id": "clip-silent",
      "in": 0,
      "kind": "video",
      "out": 2000000,
      "pitch": "preserve",
      "rotation": 0,
      "speed": 0.5,
      "stabilization": {
        "enabled": false,
        "strength": 1
      },
      "volume": 0
    },
    {
      "background": "#1a2b3c",
      "duration": 3000000,
      "effects": [],
      "id": "clip-text",
      "kind": "text",
      "text": {
        "align": "left",
        "bold": true,
        "box": {
          "height": 0.2,
          "width": 0.7,
          "x": 0.15,
          "y": 0.4
        },
        "color": "#ffffff",
        "content": "Title card",
        "entry": {
          "id": "text.fade-in@1"
        },
        "exit": {
          "id": "text.slide-out@1",
          "params": {
            "direction": "down"
          }
        },
        "fontId": "future-font-9",
        "italic": true,
        "size": 0.12
      },
      "transitionIn": {
        "duration": 500000,
        "id": "transition.crossfade@1"
      }
    }
  ]
}
`;
