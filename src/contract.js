// Contrato aprobado v0.1.0. Única fuente de IDs, teclas y valores.
export default {
  "game": {
    "id": "motorkombat",
    "version": "0.1.0",
    "target": "web",
    "renderEngine": "three.js",
    "language": "es",
    "maxPlayers": 1,
    "aiOpponents": 1
  },
  "graphics": {
    "artStyle": "ps2_low_poly_dark",
    "textureQuality": "low",
    "shadows": false,
    "dynamicLighting": false,
    "postProcessing": false,
    "fog": {
      "enabled": true,
      "color": "#171820",
      "near": 35,
      "far": 150
    },
    "antialias": false,
    "adaptiveResolution": true
  },
  "race": {
    "laps": 3,
    "kartCount": 2,
    "startingPositions": [
      {
        "id": "player",
        "gridPosition": 1
      },
      {
        "id": "ai_01",
        "gridPosition": 2
      }
    ],
    "checkpointValidation": true,
    "respawn": {
      "enabled": true,
      "useLastValidCheckpoint": true,
      "resetVelocity": true
    }
  },
  "track": {
    "id": "oval_01",
    "name": "[POR DEFINIR]",
    "shape": "oval",
    "checkpoints": [
      {
        "id": "cp_start",
        "type": "start_finish",
        "order": 0
      },
      {
        "id": "cp_01",
        "type": "checkpoint",
        "order": 1
      },
      {
        "id": "cp_02",
        "type": "checkpoint",
        "order": 2
      },
      {
        "id": "cp_03",
        "type": "checkpoint",
        "order": 3
      }
    ],
    "hazards": [
      {
        "id": "hazard_01",
        "type": "instant_death",
        "respawn": true
      },
      {
        "id": "hazard_02",
        "type": "instant_death",
        "respawn": true
      }
    ]
  },
  "karts": [
    {
      "id": "kart_projectile",
      "archetype": "front_projectile",
      "special": {
        "id": "front_projectile",
        "activation": "front",
        "usesPickupCharge": true,
        "behavior": "[POR DEFINIR]"
      }
    },
    {
      "id": "kart_bomber",
      "archetype": "rear_bomb",
      "special": {
        "id": "rear_bomb",
        "activation": "rear",
        "usesPickupCharge": true,
        "behavior": "[POR DEFINIR]"
      }
    }
  ],
  "controls": {
    "keyboard": {
      "accelerate": [
        "ArrowUp",
        "KeyW"
      ],
      "reverse": [
        "ArrowDown",
        "KeyS"
      ],
      "steerLeft": [
        "ArrowLeft",
        "KeyA"
      ],
      "steerRight": [
        "ArrowRight",
        "KeyD"
      ],
      "powerSlide": [
        "Space"
      ],
      "rearView": [
        "KeyB"
      ],
      "bumpLeft": [
        "KeyQ"
      ],
      "bumpRight": [
        "KeyE"
      ],
      "special": [
        "KeyF"
      ]
    },
    "touch": {
      "enabled": true,
      "optional": true,
      "buttons": [
        "accelerate",
        "reverse",
        "steerLeft",
        "steerRight",
        "powerSlide",
        "rearView",
        "bumpLeft",
        "bumpRight",
        "special"
      ]
    }
  },
  "pickups": [
    {
      "id": "green_lightning",
      "type": "boost",
      "color": "#00FF55",
      "durationSeconds": 4,
      "stackable": false
    },
    {
      "id": "golden_star",
      "type": "special_charge",
      "color": "#FFD700",
      "chargesGranted": 1,
      "maxCharges": 1
    }
  ],
  "boost": {
    "activeDurationSeconds": 4,
    "stackable": false
  },
  "ai": {
    "id": "ai_01",
    "difficulty": "basic",
    "rubberBanding": {
      "enabled": false
    },
    "usesTrackCheckpoints": true,
    "canCollectPickups": true,
    "canUseSpecial": true
  },
  "performance": {
    "targetFPS": 60,
    "physicsHz": 60,
    "maxDeltaTime": 0.1,
    "mobileFriendly": true
  }
};
