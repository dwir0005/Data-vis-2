const REGION_FILES = {
  EDM: "edm_interest_by_region.csv",
  House: "house_music_interest_by_region.csv",
  Techno: "techno_music_interest_by_region.csv",
  Trance: "trance_interest_by_region.csv"
};

const TIME_FILES = {
  EDM: "edm_interest_over_time.csv",
  House: "house_music_interest_over_time.csv",
  Techno: "techno_music_interest_over_time.csv",
  Trance: "trance_music_interest_over_time.csv"
};

const EDM_TRACKS_FILE = "EDMHits.csv";

const SUBGENRE_COLORS = {
  EDM: "#ffd166",
  House: "#ff3d8a",
  Techno: "#4cc9f0",
  Trance: "#9d4edd"
};

const PERIOD_COLORS = {
  "1990s": "#4cc9f0",
  "2000s": "#06ffa5",
  "2010s": "#ff3d8a",
  "2020s": "#ffd166",
  "Unknown": "#aaaaaa"
};

function showMessage(divId, message) {
  const el = document.querySelector(divId);
  if (el) el.innerHTML = `<div class="no-data">${message}</div>`;
}

async function safeRun(name, divId, fn) {
  try {
    await fn();
  } catch (error) {
    console.warn(`${name} skipped:`, error);
    showMessage(divId, `${name} could not be displayed. Check that the required CSV file exists and has the correct headers.`);
  }
}

async function loadFlexibleCSV(filePath) {
  const response = await fetch(filePath);
  if (!response.ok) throw new Error(`Could not load ${filePath}`);

  const text = await response.text();
  const cleanText = text.replace(/^\uFEFF/, "").trim();
  if (!cleanText) return { headers: [], rows: [] };

  const firstLine = cleanText.split(/\r?\n/)[0];
  const delimiter = firstLine.includes(";") ? ";" : ",";

  const lines = cleanText.split(/\r?\n/).filter(line => line.trim() !== "");
  const originalHeaders = lines[0].split(delimiter).map(h => h.trim());
  const headers = originalHeaders.map(h =>
    h.toLowerCase().replace(/\s+/g, "_").replace(/:+/g, "").replace(/[()]/g, "")
  );

  const rows = lines.slice(1).map(line => {
    const values = line.split(delimiter);
    const row = {};
    headers.forEach((header, index) => {
      row[header] = values[index] ? values[index].trim() : "";
    });
    row.__headers = headers;
    return row;
  });

  return { headers, rows };
}

function getValue(row, keys, fallbackHeaderIndex = null) {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== "") return row[key];
  }
  if (fallbackHeaderIndex !== null && row.__headers && row.__headers[fallbackHeaderIndex]) {
    return row[row.__headers[fallbackHeaderIndex]];
  }
  return "";
}

function toNumber(value) {
  if (value === undefined || value === null || value === "") return null;
  const n = Number(String(value).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function cleanCountryName(name) {
  const replacements = {
    "United States": "United States of America",
    "USA": "United States of America",
    "Türkiye": "Turkey",
    "Czechia": "Czech Republic",
    "Eswatini": "Swaziland",
    "St Helena": "Saint Helena"
  };
  return replacements[name] || name;
}

function coordCountryName(name) {
  const replacements = {
    "United States of America": "United States",
    "Saint Helena": "Saint Helena"
  };
  return replacements[name] || name;
}

function keyName(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "");
}

function getPeriod(year) {
  if (!Number.isFinite(year)) return "Unknown";
  if (year < 2000) return "1990s";
  if (year < 2010) return "2000s";
  if (year < 2020) return "2010s";
  return "2020s";
}

function average(values) {
  const nums = values.filter(v => Number.isFinite(v));
  if (nums.length === 0) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function groupBy(array, keyGetter) {
  const map = new Map();
  array.forEach(item => {
    const key = keyGetter(item);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  });
  return map;
}

async function loadInterestByRegion(genre) {
  const table = await loadFlexibleCSV(REGION_FILES[genre]);
  return table.rows
    .map(row => {
      const country = getValue(row, ["country", "region", "subregion"], 0);
      const interest = getValue(row, ["interest", genre.toLowerCase()], 1);
      return {
        country: cleanCountryName(country),
        raw_country: country,
        genre,
        interest: toNumber(interest) ?? 0
      };
    })
    .filter(d => d.country);
}

async function loadInterestOverTime() {
  const all = [];

  for (const [genre, file] of Object.entries(TIME_FILES)) {
    try {
      const table = await loadFlexibleCSV(file);
      table.rows.forEach(row => {
        const rawDate = getValue(row, ["date", "week", "time"], 0);
        const rawInterest = getValue(row, ["interest", genre.toLowerCase()], 1);
        const interest = toNumber(rawInterest);

        if (rawDate && interest !== null) {
          const date = new Date(rawDate);
          if (!isNaN(date)) {
            all.push({ date, interest, genre });
          }
        }
      });
    } catch (error) {
      console.warn(`Skipping ${genre} time file:`, error.message);
    }
  }

  return all;
}

async function loadTracks() {
  const table = await loadFlexibleCSV(EDM_TRACKS_FILE);

  return table.rows.map(row => {
    const year = toNumber(getValue(row, ["year"], 3));
    const popularity = toNumber(getValue(row, ["popularity"]));
    const danceability = toNumber(getValue(row, ["danceability"]));
    const energy = toNumber(getValue(row, ["energy"]));
    const tempo = toNumber(getValue(row, ["tempo"]));
    const valence = toNumber(getValue(row, ["valence"]));
    const acousticness = toNumber(getValue(row, ["acousticness"]));
    const instrumentalness = toNumber(getValue(row, ["instrumentalness"]));
    const liveness = toNumber(getValue(row, ["liveness"]));
    const speechiness = toNumber(getValue(row, ["speechiness"]));

    return {
      track: getValue(row, ["track"], 0) || "Unknown track",
      artist: getValue(row, ["artist"], 1) || "Unknown artist",
      album: getValue(row, ["album"], 2) || "",
      year,
      period: getPeriod(year),
      popularity,
      danceability,
      energy,
      tempo,
      valence,
      acousticness,
      instrumentalness,
      liveness,
      speechiness
    };
  }).filter(d => d.track && d.artist);
}

function hasData(data) {
  return Array.isArray(data) && data.length > 0;
}

async function createEDMChoroplethMap() {
  const edmData = await loadInterestByRegion("EDM");

  const spec = {
    "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
    "width": 940,
    "height": 500,
    "background": "transparent",
    "projection": {"type": "equalEarth"},
    "layer": [
      {"data": {"sphere": true}, "mark": {"type": "geoshape", "fill": "#8fd3ff", "stroke": "#8fd3ff"}},
      {
        "data": {
          "url": "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json",
          "format": {"type": "topojson", "feature": "countries"}
        },
        "transform": [
          {
            "lookup": "properties.name",
            "from": {"data": {"values": edmData}, "key": "country", "fields": ["interest"]}
          },
          {"calculate": "isValid(datum.interest) ? datum.interest : 0", "as": "edm_interest"}
        ],
        "mark": {"type": "geoshape", "stroke": "#ffffff", "strokeWidth": 0.35},
        "encoding": {
          "color": {
            "field": "edm_interest",
            "type": "quantitative",
            "scale": {"domain": [0, 100], "range": ["#ffff66", "#fdbb84", "#fc8d59", "#e34a33", "#b30000"]},
            "legend": {"title": "EDM Interest", "orient": "bottom", "direction": "horizontal", "gradientLength": 260}
          },
          "tooltip": [
            {"field": "properties.name", "type": "nominal", "title": "Country"},
            {"field": "edm_interest", "type": "quantitative", "title": "EDM interest"}
          ]
        }
      }
    ],
    "config": {"view": {"stroke": null}, "font": "Arial"}
  };

  vegaEmbed("#edm_choropleth", spec, {"actions": false});
}

async function createSubgenreBubbleMap() {
  const house = await loadInterestByRegion("House");
  const techno = await loadInterestByRegion("Techno");
  const trance = await loadInterestByRegion("Trance");

  const subgenreRows = [...house, ...techno, ...trance]
    .filter(d => d.interest > 0)
    .map(d => ({ country: coordCountryName(d.country), genre: d.genre, interest: d.interest }));

  const coordTable = await loadFlexibleCSV("https://raw.githubusercontent.com/google/dspl/master/samples/google/canonical/countries.csv");
  const coordMap = {};
  coordTable.rows.forEach(d => {
    const name = getValue(d, ["name"], 3);
    coordMap[keyName(name)] = {
      latitude: toNumber(getValue(d, ["latitude"], 1)),
      longitude: toNumber(getValue(d, ["longitude"], 2))
    };
  });

  const manualCoords = {
    "unitedstatesofamerica": {latitude: 37.0902, longitude: -95.7129},
    "unitedstates": {latitude: 37.0902, longitude: -95.7129},
    "unitedkingdom": {latitude: 55.3781, longitude: -3.4360},
    "australia": {latitude: -25.2744, longitude: 133.7751},
    "philippines": {latitude: 12.8797, longitude: 121.7740},
    "ireland": {latitude: 53.1424, longitude: -7.6921},
    "southafrica": {latitude: -30.5595, longitude: 22.9375},
    "china": {latitude: 35.8617, longitude: 104.1954},
    "newzealand": {latitude: -40.9006, longitude: 174.8860},
    "canada": {latitude: 56.1304, longitude: -106.3468},
    "japan": {latitude: 36.2048, longitude: 138.2529},
    "germany": {latitude: 51.1657, longitude: 10.4515},
    "france": {latitude: 46.2276, longitude: 2.2137},
    "netherlands": {latitude: 52.1326, longitude: 5.2913},
    "brazil": {latitude: -14.2350, longitude: -51.9253},
    "india": {latitude: 20.5937, longitude: 78.9629},
    "indonesia": {latitude: -0.7893, longitude: 113.9213}
  };

  const bubbleData = subgenreRows.map(d => {
    const coords = coordMap[keyName(d.country)] || manualCoords[keyName(d.country)];
    return coords ? {...d, ...coords} : null;
  }).filter(Boolean);

  if (!hasData(bubbleData)) {
    showMessage("#subgenre_bubble_map", "No subgenre country data could be matched to map coordinates.");
    return;
  }

  const spec = {
    "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
    "width": 940,
    "height": 500,
    "background": "#eaf4fb",
    "projection": {"type": "equalEarth"},
    "layer": [
      {"data": {"sphere": true}, "mark": {"type": "geoshape", "fill": "#dff3ff"}},
      {
        "data": {"url": "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json", "format": {"type": "topojson", "feature": "countries"}},
        "mark": {"type": "geoshape", "fill": "#d6d6d6", "stroke": "#ffffff", "strokeWidth": 0.5}
      },
      {
        "data": {"values": bubbleData},
        "mark": {"type": "circle", "opacity": 0.72, "stroke": "#222222", "strokeWidth": 0.7},
        "encoding": {
          "longitude": {"field": "longitude", "type": "quantitative"},
          "latitude": {"field": "latitude", "type": "quantitative"},
          "size": {"field": "interest", "type": "quantitative", "title": "Search interest", "scale": {"range": [40, 1300]}},
          "color": {
            "field": "genre",
            "type": "nominal",
            "title": "Subgenre",
            "scale": {"domain": ["House", "Techno", "Trance"], "range": [SUBGENRE_COLORS.House, SUBGENRE_COLORS.Techno, SUBGENRE_COLORS.Trance]}
          },
          "tooltip": [
            {"field": "country", "type": "nominal", "title": "Country"},
            {"field": "genre", "type": "nominal", "title": "Subgenre"},
            {"field": "interest", "type": "quantitative", "title": "Search interest"}
          ]
        }
      }
    ],
    "config": {"view": {"stroke": null}, "font": "Arial"}
  };

  vegaEmbed("#subgenre_bubble_map", spec, {"actions": false});
}

async function multiTimeLine() {
  const data = await loadInterestOverTime();

  if (!data.length) {
    return showMessage("#multi_interest", "No usable time-series data found.");
  }

  const spec = {
    "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
    "width": 920,
    "height": 340,
    "data": {
      "values": data
    },
    "mark": {
      "type": "line",
      "interpolate": "monotone",
      "strokeWidth": 2.3,
      "point": true
    },
    "encoding": {
      "x": {
        "field": "date",
        "type": "temporal",
        "axis": {
          "title": null,
          "format": "%b %Y",
          "tickCount": 7
        }
      },
      "y": {
        "field": "interest",
        "type": "quantitative",
        "axis": {
          "title": "Search interest"
        }
      },
      "color": {
        "field": "genre",
        "type": "nominal",
        "scale": {
          "domain": ["EDM", "House", "Techno", "Trance"],
          "range": [
            SUBGENRE_COLORS.EDM,
            SUBGENRE_COLORS.House,
            SUBGENRE_COLORS.Techno,
            SUBGENRE_COLORS.Trance
          ]
        },
        "legend": {
          "orient": "top",
          "title": null
        }
      },
      "tooltip": [
        {"field": "date", "type": "temporal", "title": "Date"},
        {"field": "genre", "type": "nominal", "title": "Genre"},
        {"field": "interest", "type": "quantitative", "title": "Search interest"}
      ]
    },
    "config": {
      "view": {
        "stroke": null
      }
    }
  };

  vegaEmbed("#multi_interest", spec, {"actions": false}).catch(console.error);
}

async function createAnnotatedEDMArea() {
  const timeData = (await loadInterestOverTime()).filter(d => d.genre === "EDM");
  if (!hasData(timeData)) {
    showMessage("#annotated_edm", "No usable EDM time-series rows were found.");
    return;
  }

  const spec = {
    "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
    "width": 920,
    "height": 340,
    "background": "transparent",
    "data": {"values": timeData},
    "transform": [{"window": [{"op": "mean", "field": "interest", "as": "smoothed"}], "frame": [-4, 4]}],
    "layer": [
      {
        "mark": {
          "type": "area",
          "interpolate": "monotone",
          "line": {"color": "#b30000", "strokeWidth": 2},
          "color": {"x1": 1, "y1": 1, "x2": 1, "y2": 0, "gradient": "linear", "stops": [{"offset": 0, "color": "rgba(255,209,102,0.04)"}, {"offset": 1, "color": "rgba(255,61,138,0.50)"}]}
        },
        "encoding": {
          "x": {"field": "date", "type": "temporal", "axis": {"title": null, "format": "%Y"}},
          "y": {"field": "smoothed", "type": "quantitative", "axis": {"title": "Smoothed EDM search interest"}},
          "tooltip": [{"field": "date", "type": "temporal", "title": "Week of"}, {"field": "interest", "type": "quantitative", "title": "Raw"}, {"field": "smoothed", "type": "quantitative", "title": "Smoothed", "format": ".1f"}]
        }
      }
    ],
    "config": {"view": {"stroke": null}, "font": "Arial"}
  };

  vegaEmbed("#annotated_edm", spec, {"actions": false});
}

async function createAudioProfile() {
  const tracks = await loadTracks();

  const features = [
    { key: "danceability", label: "Danceability" },
    { key: "energy", label: "Energy" },
    { key: "valence", label: "Valence" },
    { key: "speechiness", label: "Speechiness" },
    { key: "acousticness", label: "Acousticness" },
    { key: "instrumentalness", label: "Instrumentalness" },
    { key: "liveness", label: "Liveness" }
  ];

  const profileData = features.map(f => {
    const values = tracks
      .map(d => d[f.key])
      .filter(v => v !== null && v !== undefined && !isNaN(v));

    if (!values.length) return null;

    let avg = values.reduce((sum, v) => sum + Number(v), 0) / values.length;

    if (avg > 100) {
      avg = avg / 1000;
    } else if (avg > 1) {
      avg = avg / 100;
    }

    return {
      feature: f.label,
      value: avg
    };
  }).filter(d => d !== null);

  if (!profileData.length) {
    return showMessage("#audio_profile", "No usable audio feature columns were found in EDMHits.csv.");
  }

  // keep colour variation
  const minValue = Math.min(...profileData.map(d => d.value));
  const maxValue = Math.max(...profileData.map(d => d.value));
  const colorMin = Math.max(0, minValue - 0.02);
  const colorMax = Math.min(1, maxValue + 0.02);

  const spec = {
    "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
    "width": 640,
    "height": 430,
    "background": "transparent",
    "padding": { "left": 70, "right": 130, "top": 50, "bottom": 55 },
    "autosize": {
      "type": "pad",
      "contains": "padding"
    },
    "data": {
      "values": profileData
    },
    "layer": [
      {
        "mark": {
          "type": "arc",
          "innerRadius": 80,
          "cornerRadius": 8,
          "padAngle": 0.04,
          "stroke": "white",
          "strokeWidth": 2.5
        },
        "encoding": {
          "theta": {
            "field": "feature",
            "type": "nominal",
            "sort": [
              "Danceability",
              "Energy",
              "Valence",
              "Speechiness",
              "Acousticness",
              "Instrumentalness",
              "Liveness"
            ]
          },
          "radius": {
            "field": "value",
            "type": "quantitative",
            "scale": {
              "domain": [0, Math.max(0.45, colorMax)],
              "rangeMin": 90,
              "rangeMax": 180
            },
            "legend": null
          },
          "color": {
            "field": "value",
            "type": "quantitative",
            "scale": {
              "domain": [colorMin, colorMax],
              "range": ["#4cc9f0", "#7b8df4", "#ff4f9a"]
            },
            "legend": {
              "title": "Average value",
              "orient": "right",
              "direction": "vertical",
              "gradientLength": 220
            }
          },
          "tooltip": [
            { "field": "feature", "type": "nominal", "title": "Feature" },
            { "field": "value", "type": "quantitative", "title": "Average", "format": ".2f" }
          ]
        }
      },
      {
        "mark": {
          "type": "text",
          "radius": 205,
          "fontSize": 15,
          "fontWeight": "bold",
          "color": "#072c45"
        },
        "encoding": {
          "theta": {
            "field": "feature",
            "type": "nominal",
            "sort": [
              "Danceability",
              "Energy",
              "Valence",
              "Speechiness",
              "Acousticness",
              "Instrumentalness",
              "Liveness"
            ]
          },
          "text": {
            "field": "feature",
            "type": "nominal"
          }
        }
      },
      {
        "data": {
          "values": [{ "label": "EDM Sound" }]
        },
        "mark": {
          "type": "text",
          "fontSize": 22,
          "fontWeight": "bold",
          "align": "center",
          "baseline": "middle",
          "color": "#072c45"
        },
        "encoding": {
          "text": { "field": "label", "type": "nominal" }
        }
      }
    ],
    "config": {
      "view": { "stroke": null },
      "font": "Arial"
    }
  };

  await vegaEmbed("#audio_profile", spec, { "actions": false });
}

async function createScatterBrush() {
  const tracks = (await loadTracks()).filter(d => d.danceability !== null && d.energy !== null && d.popularity !== null);
  if (!hasData(tracks)) {
    showMessage("#scatter_brush", "No usable danceability, energy, and popularity columns were found.");
    return;
  }

  const spec = {
    "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
    "width": 920,
    "height": 420,
    "background": "transparent",
    "data": {"values": tracks},
    "params": [{"name": "brush", "select": {"type": "interval", "encodings": ["x", "y"]}}],
    "mark": {"type": "circle", "stroke": "#111", "strokeWidth": 0.4},
    "encoding": {
      "x": {"field": "danceability", "type": "quantitative", "scale": {"domain": [0, 1]}, "axis": {"title": "Danceability "}},
      "y": {"field": "energy", "type": "quantitative", "scale": {"domain": [0, 1]}, "axis": {"title": "Energy "}},
      "size": {"field": "popularity", "type": "quantitative", "scale": {"range": [25, 350]}, "legend": {"title": "Popularity"}},
      "color": {"condition": {"param": "brush", "field": "period", "type": "nominal", "scale": {"domain": ["1990s", "2000s", "2010s", "2020s", "Unknown"], "range": [PERIOD_COLORS["1990s"], PERIOD_COLORS["2000s"], PERIOD_COLORS["2010s"], PERIOD_COLORS["2020s"], PERIOD_COLORS.Unknown]}, "legend": {"title": "Release period"}}, "value": "#c5cbd3"},
      "opacity": {"condition": {"param": "brush", "value": 0.85}, "value": 0.35},
      "tooltip": [{"field": "track", "type": "nominal"}, {"field": "artist", "type": "nominal"}, {"field": "year", "type": "quantitative"}, {"field": "danceability", "type": "quantitative", "format": ".2f"}, {"field": "energy", "type": "quantitative", "format": ".2f"}, {"field": "popularity", "type": "quantitative"}]
    },
    "config": {"view": {"stroke": null}, "font": "Arial"}
  };

  vegaEmbed("#scatter_brush", spec, {"actions": false});
}

async function createRidgelineTempo() {
  const tracks = (await loadTracks()).filter(d => d.tempo > 60 && d.tempo < 200 && d.period !== "Unknown");
  if (tracks.length < 5) {
    showMessage("#ridgeline_tempo", "Not enough usable tempo values were found.");
    return;
  }

  const spec = {
    "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
    "width": 900,
    "height": 400,
    "background": "transparent",
    "data": {"values": tracks},
    "transform": [{"density": "tempo", "groupby": ["period"], "extent": [60, 200], "steps": 100, "as": ["tempo", "density"]}],
    "mark": {"type": "area", "interpolate": "monotone", "stroke": "#111", "strokeWidth": 1, "fillOpacity": 0.82},
    "encoding": {
      "x": {"field": "tempo", "type": "quantitative", "axis": {"title": "Tempo (BPM)", "values": [80, 100, 120, 128, 140, 160, 180]}},
      "y": {"field": "density", "type": "quantitative", "axis": null, "stack": null},
      "row": {"field": "period", "type": "nominal", "sort": ["1990s", "2000s", "2010s", "2020s"], "header": {"labelAngle": 0, "labelAlign": "right", "labelFontSize": 13, "title": null}, "spacing": -8},
      "color": {"field": "period", "type": "nominal", "scale": {"domain": ["1990s", "2000s", "2010s", "2020s"], "range": [PERIOD_COLORS["1990s"], PERIOD_COLORS["2000s"], PERIOD_COLORS["2010s"], PERIOD_COLORS["2020s"]]}, "legend": null}
    },
    "config": {"view": {"stroke": null}, "font": "Arial"}
  };

  vegaEmbed("#ridgeline_tempo", spec, {"actions": false});
}

async function createTopArtists() {
  const tracks = await loadTracks();
  const groups = groupBy(tracks.filter(d => d.artist), d => d.artist);

  const artists = Array.from(groups, ([artist, rows]) => ({
    artist,
    track_count: rows.length,
    avg_popularity: average(rows.map(d => d.popularity)),
    avg_danceability: average(rows.map(d => d.danceability)),
    avg_energy: average(rows.map(d => d.energy))
  })).filter(d => d.avg_popularity !== null);

  if (!hasData(artists)) {
    showMessage("#top_artists", "No usable artist popularity values were found.");
    return;
  }

  let filtered = artists.filter(d => d.track_count >= 5);
  if (filtered.length < 10) filtered = artists.filter(d => d.track_count >= 2);
  if (filtered.length < 10) filtered = artists;

  const topArtists = filtered.sort((a, b) => b.avg_popularity - a.avg_popularity).slice(0, 20);

  const spec = {
    "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
    "width": 900,
    "height": 520,
    "background": "transparent",
    "data": {"values": topArtists},
    "layer": [
      {"mark": {"type": "bar", "cornerRadiusEnd": 5, "stroke": "#111", "strokeWidth": 0.4}, "encoding": {"x": {"field": "avg_popularity", "type": "quantitative", "axis": {"title": "Average Spotify popularity"}}, "y": {"field": "artist", "type": "nominal", "sort": "-x", "axis": {"title": null, "labelLimit": 220}}, "color": {"field": "track_count", "type": "quantitative", "scale": {"scheme": "magma"}, "legend": {"title": "Tracks"}}, "tooltip": [{"field": "artist", "type": "nominal"}, {"field": "avg_popularity", "type": "quantitative", "format": ".1f"}, {"field": "track_count", "type": "quantitative"}]}},
      {"mark": {"type": "text", "align": "left", "dx": 6, "color": "#111", "fontSize": 11, "fontWeight": 700}, "encoding": {"x": {"field": "avg_popularity", "type": "quantitative"}, "y": {"field": "artist", "type": "nominal", "sort": "-x"}, "text": {"field": "avg_popularity", "type": "quantitative", "format": ".0f"}}}
    ],
    "config": {"view": {"stroke": null}, "font": "Arial"}
  };

  vegaEmbed("#top_artists", spec, {"actions": false});
}

async function createFeatureHeatmap() {
  const tracks = await loadTracks();
  const features = ["danceability", "energy", "valence", "speechiness", "liveness", "acousticness", "instrumentalness"];
  const rows = [];
  const byYear = groupBy(tracks.filter(d => d.year >= 2000 && d.year <= 2026), d => d.year);

  Array.from(byYear, ([year, yearRows]) => {
    features.forEach(feature => {
      const value = average(yearRows.map(d => d[feature]));
      if (value !== null) rows.push({year, feature, value});
    });
  });

  if (!hasData(rows)) {
    showMessage("#heatmap_features", "No usable year-feature averages were found.");
    return;
  }

  const spec = {
    "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
    "width": 920,
    "height": 320,
    "background": "transparent",
    "data": {"values": rows},
    "mark": {"type": "rect", "stroke": "#ffffff", "strokeWidth": 1},
    "encoding": {
      "x": {"field": "year", "type": "ordinal", "axis": {"title": null, "labelAngle": -45}},
      "y": {"field": "feature", "type": "nominal", "sort": features, "axis": {"title": null}},
      "color": {"field": "value", "type": "quantitative", "scale": {"scheme": "magma", "domain": [0, 1]}, "legend": {"title": "Average value", "orient": "bottom", "gradientLength": 220}},
      "tooltip": [{"field": "year", "type": "quantitative"}, {"field": "feature", "type": "nominal"}, {"field": "value", "type": "quantitative", "format": ".3f"}]
    },
    "config": {"view": {"stroke": null}, "font": "Arial"}
  };

  vegaEmbed("#heatmap_features", spec, {"actions": false});
}

async function createValenceStrip() {
  const tracks = (await loadTracks()).filter(d => d.valence !== null && d.period !== "Unknown");
  if (!hasData(tracks)) {
    showMessage("#valence_strip", "No usable valence values were found.");
    return;
  }

  const spec = {
    "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
    "width": 920,
    "height": 370,
    "background": "transparent",
    "data": {"values": tracks},
    "transform": [{"calculate": "(random() - 0.5) * 0.75", "as": "jitter"}],
    "mark": {"type": "circle", "size": 55, "opacity": 0.72, "stroke": "#111", "strokeWidth": 0.35},
    "encoding": {
      "x": {"field": "valence", "type": "quantitative", "scale": {"domain": [0, 1]}, "axis": {"title": " Darker mood        Valence        Happier / brighter "}},
      "y": {"field": "period", "type": "nominal", "sort": ["1990s", "2000s", "2010s", "2020s"], "axis": {"title": null}},
      "yOffset": {"field": "jitter", "type": "quantitative"},
      "color": {"field": "period", "type": "nominal", "scale": {"domain": ["1990s", "2000s", "2010s", "2020s"], "range": [PERIOD_COLORS["1990s"], PERIOD_COLORS["2000s"], PERIOD_COLORS["2010s"], PERIOD_COLORS["2020s"]]}, "legend": null},
      "tooltip": [{"field": "track", "type": "nominal"}, {"field": "artist", "type": "nominal"}, {"field": "year", "type": "quantitative"}, {"field": "valence", "type": "quantitative", "format": ".2f"}, {"field": "energy", "type": "quantitative", "format": ".2f"}]
    },
    "config": {"view": {"stroke": null}, "font": "Arial"}
  };

  vegaEmbed("#valence_strip", spec, {"actions": false});
}

async function createVibeFinder() {
  const tracks = (await loadTracks()).filter(d => d.danceability !== null && d.energy !== null);
  if (!hasData(tracks)) {
    showMessage("#vibe_finder", "No usable danceability and energy values were found.");
    return;
  }

  const spec = {
    "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
    "width": 920,
    "height": 420,
    "background": "transparent",
    "data": {"values": tracks},
    "params": [
      {"name": "target_dance", "value": 0.7, "bind": {"input": "range", "min": 0, "max": 1, "step": 0.05, "name": "Danceability around: "}},
      {"name": "target_energy", "value": 0.8, "bind": {"input": "range", "min": 0, "max": 1, "step": 0.05, "name": "Energy around: "}}
    ],
    "mark": {"type": "circle", "stroke": "#111", "strokeWidth": 0.5},
    "encoding": {
      "x": {"field": "danceability", "type": "quantitative", "scale": {"domain": [0, 1]}, "axis": {"title": "Danceability "}},
      "y": {"field": "energy", "type": "quantitative", "scale": {"domain": [0, 1]}, "axis": {"title": "Energy "}},
      "color": {"condition": {"test": "abs(datum.danceability - target_dance) <= 0.1 && abs(datum.energy - target_energy) <= 0.1", "field": "period", "type": "nominal", "scale": {"domain": ["1990s", "2000s", "2010s", "2020s", "Unknown"], "range": [PERIOD_COLORS["1990s"], PERIOD_COLORS["2000s"], PERIOD_COLORS["2010s"], PERIOD_COLORS["2020s"], PERIOD_COLORS.Unknown]}}, "value": "#c9c9d6"},
      "opacity": {"condition": {"test": "abs(datum.danceability - target_dance) <= 0.1 && abs(datum.energy - target_energy) <= 0.1", "value": 0.95}, "value": 0.18},
      "size": {"condition": {"test": "abs(datum.danceability - target_dance) <= 0.1 && abs(datum.energy - target_energy) <= 0.1", "value": 160}, "value": 45},
      "tooltip": [{"field": "track", "type": "nominal"}, {"field": "artist", "type": "nominal"}, {"field": "year", "type": "quantitative"}, {"field": "danceability", "type": "quantitative", "format": ".2f"}, {"field": "energy", "type": "quantitative", "format": ".2f"}, {"field": "popularity", "type": "quantitative"}]
    },
    "config": {"view": {"stroke": null}, "font": "Arial"}
  };

  vegaEmbed("#vibe_finder", spec, {"actions": false});
}

async function drawAll() {
  safeRun("EDM choropleth map", "#edm_choropleth", createEDMChoroplethMap);
  safeRun("Subgenre bubble map", "#subgenre_bubble_map", createSubgenreBubbleMap);
  safeRun("Multi-line interest chart", "#multi_interest", multiTimeLine);
  safeRun("Annotated EDM area chart", "#annotated_edm", createAnnotatedEDMArea);
  safeRun("Audio profile chart", "#audio_profile", createAudioProfile);
  safeRun("Danceability-energy scatter plot", "#scatter_brush", createScatterBrush);
  safeRun("Ridgeline tempo chart", "#ridgeline_tempo", createRidgelineTempo);
  safeRun("Top artists chart", "#top_artists", createTopArtists);
  safeRun("Feature heatmap", "#heatmap_features", createFeatureHeatmap);
  safeRun("Valence strip plot", "#valence_strip", createValenceStrip);
  safeRun("Vibe finder", "#vibe_finder", createVibeFinder);
}

drawAll();
