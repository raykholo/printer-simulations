// Board wiring and physical constants.
export const machines = {
  "ender-3": {
    "mcu": "atmega1284p",
    "boot_s": 8.0,
    "serial": {
      "kind": "uart",
      "port": 0,
      "baud": 115200
    },
    "axes": {
      "X": {
        "steps_per_mm": 80,
        "travel": [
          -2,
          237
        ],
        "start": 50,
        "home": 0,
        "step": "PD7",
        "dir": "PC5",
        "enable": "PD6",
        "minus": "high"
      },
      "Y": {
        "steps_per_mm": 80,
        "travel": [
          -2,
          237
        ],
        "start": 40,
        "home": 0,
        "step": "PC6",
        "dir": "PC7",
        "enable": "PD6",
        "minus": "high"
      },
      "Z": {
        "steps_per_mm": 400,
        "travel": [
          -1,
          252
        ],
        "start": 6,
        "home": 0,
        "step": "PB3",
        "dir": "PB2",
        "enable": "PA5",
        "minus": "low"
      },
      "E": {
        "steps_per_mm": 93,
        "step": "PB1",
        "dir": "PB0",
        "enable": "PD6",
        "minus": "high"
      }
    },
    "switches": {
      "x_min": {
        "pin": "PC2",
        "axis": "X",
        "side": "min",
        "at": 0,
        "closed": "high"
      },
      "y_min": {
        "pin": "PC3",
        "axis": "Y",
        "side": "min",
        "at": 0,
        "closed": "high"
      },
      "z_min": {
        "pin": "PC4",
        "axis": "Z",
        "side": "min",
        "at": 0,
        "closed": "high"
      }
    },
    "heaters": {
      "nozzle": {
        "pin": "PD5",
        "pwm": "1A",
        "adc": 7,
        "physics": "hotend-40w",
        "sensor": "ntc100k"
      },
      "bed": {
        "pin": "PD4",
        "pwm": "1B",
        "adc": 6,
        "physics": "bed-235",
        "sensor": "ntc100k"
      }
    },
    "fans": {
      "part": {
        "pin": "PB4",
        "pwm": "0B"
      }
    },
    "sd": {
      "select": "PA0"
    },
    "screen": {
      "kind": "st7920",
      "pins": [
        "PA3",
        "PC1",
        "PA1"
      ],
      "knob": [
        "PD3",
        "PD2",
        "PC0",
        "PA4"
      ]
    }
  },
  "printrbot-play": {
    "mcu": "at90usb1286",
    "bed_mm": [100, 100, 130],
    "boot_s": 5.0,
    "serial": {
      "kind": "usb"
    },
    "axes": {
      "X": {
        "steps_per_mm": 80,
        "travel": [
          -2,
          102
        ],
        "start": 50,
        "home": 0,
        "step": "PA0",
        "dir": "PA1",
        "enable": "PE7",
        "minus": "high"
      },
      "Y": {
        "steps_per_mm": 80,
        "travel": [
          -4,
          102
        ],
        "start": 60,
        "home": 100,
        "step": "PA2",
        "dir": "PA3",
        "enable": "PE6",
        "minus": "high"
      },
      "Z": {
        "steps_per_mm": 2020,
        "travel": [
          -1,
          133
        ],
        "start": 8,
        "home": 0,
        "step": "PA4",
        "dir": "PA5",
        "enable": "PC7",
        "minus": "high"
      },
      "E": {
        "steps_per_mm": 94.5,
        "step": "PA6",
        "dir": "PA7",
        "enable": "PC3",
        "minus": "low"
      }
    },
    "switches": {
      "x_min": {
        "pin": "PE3",
        "axis": "X",
        "side": "min",
        "at": 0,
        "closed": "high"
      },
      "y_max": {
        "pin": "PB4",
        "axis": "Y",
        "side": "max",
        "at": 100,
        "closed": "high"
      },
      "z_probe": {
        "pin": "PE4",
        "axis": "Z",
        "side": "min",
        "at": 0,
        "closed": "low",
        "probe": {
          "x": 20,
          "y": 0,
          "bed_x": 120,
          "bed_y": 102
        }
      }
    },
    "heaters": {
      "nozzle": {
        "pin": "PC5",
        "pwm": "3B",
        "adc": 1,
        "physics": "hotend-40w",
        "sensor": "ntc100k"
      }
    },
    "fans": {
      "part": {
        "pin": "PC6",
        "pwm": "3A"
      }
    },
    "analog": {
      "0": 5000
    }
  },
  "reprap-i3-ramps": {
    "mcu": "atmega2560",
    "boot_s": 8.0,
    "serial": {
      "kind": "uart",
      "port": 0,
      "baud": 250000
    },
    "axes": {
      "X": {
        "steps_per_mm": 80,
        "travel": [
          4,
          209
        ],
        "start": 50,
        "home": 6,
        "step": "PF0",
        "dir": "PF1",
        "enable": "PD7",
        "minus": "low"
      },
      "Y": {
        "steps_per_mm": 80,
        "travel": [
          1,
          184
        ],
        "start": 40,
        "home": 3,
        "step": "PF6",
        "dir": "PF7",
        "enable": "PF2",
        "minus": "high"
      },
      "Z": {
        "steps_per_mm": 4000,
        "travel": [
          -1,
          177
        ],
        "start": 16,
        "home": 0,
        "step": "PL3",
        "dir": "PL1",
        "enable": "PK0",
        "minus": "high"
      },
      "E": {
        "steps_per_mm": 104.4,
        "step": "PA4",
        "dir": "PA6",
        "enable": "PA2",
        "minus": "high"
      }
    },
    "switches": {
      "x_min": {
        "pin": "PE5",
        "axis": "X",
        "side": "min",
        "at": 6,
        "closed": "low"
      },
      "y_min": {
        "pin": "PJ1",
        "axis": "Y",
        "side": "min",
        "at": 3,
        "closed": "low"
      },
      "z_probe": {
        "pin": "PD3",
        "axis": "Z",
        "side": "min",
        "at": 10.75,
        "closed": "low",
        "probe": {
          "x": 38,
          "y": -7,
          "bed_x": 209,
          "bed_y": 184
        }
      }
    },
    "heaters": {
      "nozzle": {
        "pin": "PB4",
        "pwm": "2A",
        "adc": 13,
        "physics": "hotend-40w",
        "sensor": "semitec-104gt2"
      },
      "bed": {
        "pin": "PH5",
        "pwm": "4C",
        "adc": 14,
        "physics": "bed-200",
        "sensor": "ntc100k"
      }
    },
    "fans": {
      "part": {
        "pin": "PH6",
        "pwm": "2B"
      }
    }
  }
}
export const physics = {"ambient": 25.0, "heaters": {"hotend-40w": {"power": 40.0, "heat_capacity": 16.7, "loss": 0.068, "loss_fan": 0.029, "follow": 0.22}, "hotend-30w": {"power": 30.0, "heat_capacity": 16.7, "loss": 0.068, "loss_fan": 0.029, "follow": 0.22}, "bed-200": {"power": 120.0, "heat_capacity": 292.0, "loss": 0.8, "loss_fan": 0.0, "follow": 0.3}, "bed-235": {"power": 220.0, "heat_capacity": 751.0, "loss": 1.1, "loss_fan": 0.0, "follow": 0.3}, "bed-300": {"power": 400.0, "heat_capacity": 1306.0, "loss": 1.9, "loss_fan": 0.0, "follow": 0.3}}, "sensors": {"ntc100k": {"kind": "ntc", "pullup": 4700, "open": 5000, "short": 0, "table": [[-15, 1598000], [-10, 682171], [-5, 432400], [0, 315840], [5, 248358], [10, 195638], [15, 155570], [20, 121829], [25, 99824], [30, 79653], [35, 64983], [40, 52539], [45, 42905], [50, 35368], [55, 29160], [60, 24264], [65, 20212], [70, 16958], [75, 14304], [80, 12112], [85, 10279], [90, 8730], [95, 7472], [100, 6430], [105, 5530], [110, 4783], [115, 4155], [120, 3619], [125, 3156], [130, 2766], [135, 2423], [140, 2139], [145, 1886], [150, 1668], [155, 1480], [160, 1318], [165, 1178], [170, 1051], [175, 943], [180, 846], [185, 764], [190, 690], [195, 625], [200, 561], [205, 509], [210, 464], [215, 420], [220, 388], [225, 351], [230, 324], [235, 298], [240, 272], [245, 252], [250, 231], [255, 211], [260, 196], [265, 181], [270, 166], [275, 157], [280, 147], [285, 132], [290, 127], [295, 118], [300, 108], [305, 103], [310, 94], [315, 89], [320, 84]]}, "semitec-104gt2": {"kind": "ntc", "pullup": 4700, "open": 5000, "short": 0, "table": [[0, 365154], [10, 204348], [20, 125249], [30, 79653], [40, 51208], [50, 33460], [60, 22464], [70, 15418], [80, 10810], [90, 7692], [100, 5552], [110, 4090], [120, 3043], [130, 2299], [140, 1754], [150, 1363], [160, 1065], [170, 839], [180, 672], [190, 543], [200, 437], [210, 361], [220, 298], [230, 247], [240, 206], [250, 176], [260, 147], [270, 127], [280, 108], [290, 94], [300, 79]]}, "pt100-amp": {"kind": "pt100-amp", "pullup": 4700, "gain": 10.63, "open": 5000, "short": 0}, "thermocouple-k": {"kind": "thermocouple-k"}}}
