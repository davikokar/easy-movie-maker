// Schema version 1, the walking skeleton: photo, video, and audio assets; two photo clips, one with Pan & Zoom;
// a video clip; a crossfade; one music clip.
export const v1Skeleton = String.raw`{
  "schemaVersion": 1,
  "assets": {
    "photo-1": {
      "fileName": "beach.jpg",
      "fingerprint": "fp1-2345678-a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4",
      "id": "photo-1",
      "kind": "photo",
      "locations": {
        "windows": "C:\\Users\\Anna\\Pictures\\beach.jpg"
      },
      "metadata": {
        "height": 3024,
        "mimeType": "image/jpeg",
        "orientation": 1,
        "width": 4032
      }
    },
    "photo-2": {
      "fileName": "dunes.jpg",
      "fingerprint": "fp1-1987654-b2c3d4e5b2c3d4e5b2c3d4e5b2c3d4e5b2c3d4e5b2c3d4e5b2c3d4e5b2c3d4e5",
      "id": "photo-2",
      "kind": "photo",
      "locations": {
        "windows": "C:\\Users\\Anna\\Pictures\\dunes.jpg"
      },
      "metadata": {
        "height": 4032,
        "mimeType": "image/jpeg",
        "orientation": 6,
        "width": 3024
      }
    },
    "song-1": {
      "fileName": "song.mp3",
      "fingerprint": "fp1-5123456-d4e5f6a7d4e5f6a7d4e5f6a7d4e5f6a7d4e5f6a7d4e5f6a7d4e5f6a7d4e5f6a7",
      "id": "song-1",
      "kind": "audio",
      "locations": {
        "windows": "C:\\Users\\Anna\\Music\\song.mp3"
      },
      "metadata": {
        "channels": 2,
        "codec": "mp3",
        "duration": 30000000,
        "mimeType": "audio/mpeg",
        "sampleRate": 44100
      }
    },
    "video-1": {
      "fileName": "waves.mp4",
      "fingerprint": "fp1-48230012-c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6",
      "id": "video-1",
      "kind": "video",
      "locations": {
        "windows": "C:\\Users\\Anna\\Videos\\waves.mp4"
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
        "rotation": 0,
        "videoCodec": "avc1.64001f",
        "width": 1920
      }
    }
  },
  "canvas": {
    "aspect": {
      "h": 9,
      "w": 16
    },
    "background": "black"
  },
  "captions": [],
  "defaultFit": "fit",
  "ducking": {
    "amount": 0.25,
    "enabled": true
  },
  "id": "project-skeleton",
  "music": [
    {
      "clips": [
        {
          "assetId": "song-1",
          "fadeIn": 0,
          "fadeOut": 2000000,
          "id": "music-clip-1",
          "in": 0,
          "out": 20000000,
          "start": 0,
          "volume": 1
        }
      ],
      "id": "music-1",
      "volume": 1
    }
  ],
  "name": "Skeleton",
  "narration": {
    "clips": [],
    "volume": 1
  },
  "sequence": [
    {
      "assetId": "photo-1",
      "duration": 4000000,
      "effects": [],
      "id": "clip-1",
      "kind": "photo",
      "panZoom": {
        "end": {
          "height": 0.8,
          "width": 0.8,
          "x": 0.1,
          "y": 0.1
        },
        "presetId": "panzoom.slow-zoom@1",
        "start": {
          "height": 1,
          "width": 1,
          "x": 0,
          "y": 0
        }
      },
      "rotation": 0
    },
    {
      "assetId": "video-1",
      "audioEnabled": true,
      "audioFadeIn": "none",
      "audioFadeOut": "none",
      "effects": [],
      "id": "clip-2",
      "in": 1000000,
      "kind": "video",
      "out": 9000000,
      "pitch": "preserve",
      "rotation": 0,
      "speed": 1,
      "transitionIn": {
        "duration": 1000000,
        "id": "transition.crossfade@1"
      },
      "volume": 1
    },
    {
      "assetId": "photo-2",
      "duration": 3000000,
      "effects": [],
      "id": "clip-3",
      "kind": "photo",
      "rotation": 0,
      "transitionIn": {
        "duration": 500000,
        "id": "transition.crossfade@1"
      }
    }
  ]
}
`;
