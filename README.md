# HoloEnergy

HoloEnergy is a provenance-aware energy simulation layer for marine robots in
HoloOcean. It couples vehicle dynamics, arbitrary actuator layouts, electrical models
of real components (thrusters, sensors, computers, modems, converters), underwater
communication activity and battery behaviour, and estimates mission energy and the
performance that remains available, stating for every predicted watt where its
parameters come from and how good that evidence is. It is a Python API first; the
dashboard is an optional client of the same data. BlueROV2 is the reference case, not
a requirement: other vehicles, batteries and backends use the same API.

**Validation status.** No real vehicle has been validated. The HoloOcean backend is
*verified* (it applies its own SI drag equation at 100 Hz after a one-line patch);
that does not make HoloOcean's BlueROV2 hydrodynamics a validated model of the real
vehicle (see [external comparison](docs/bluerov2_hydrodynamic_external_comparison.md)).

## Configure your own robot

Any vehicle can be described with the typed builder (`RobotEnergyProfile`, `ThrusterProfile`,
`BatteryProfile`, component profiles, `EvidenceSourceSpec`, `EvidenceRecordSpec`, `Ref`),
without a built-in vehicle profile. Each parameter is linked to an evidence record, and
`validate()` reports the scientific warnings before a run. See
[docs/generic_framework.md](docs/generic_framework.md) (builder, YAML evidence keys, decision
helpers, new-hardware workflow, what is not modelled) and the runnable
[examples/custom_robot_from_components.py](examples/custom_robot_from_components.py).

## Why actuator effort

Propulsion power follows the effort the controller commands against the simulated
environment, not the vehicle's speed over ground. A vehicle holding station in a current
barely moves and still spends most of its energy. A model in speed through the water does
better, but it cannot say which actuators work, so it cannot separate layouts, orientations
or heave from surge. The earlier comparison with such baselines is model versus model, not
validation. Its error follows the current direction (forward or reverse T200 branch) and
Unreal's ground-referenced damping, not drag isotropy (review B-06).

## Usage modes

| Mode | Use it for | What to read in the output |
| --- | --- | --- |
| **Engineering** | Comparing design and mission alternatives with the packaged profiles: layouts, payload schedules, link choices | Relative differences between runs on the same backend. Absolute energies follow the simulator's hydrodynamics. Check `evidence["scientific_warnings"]` before quoting a number. |
| **Evidence-backed** | Estimates that must state their basis, such as reports or proposals | Link every load to a registry record. Set `evidence: {double_counting: error}`. Report the energy share per grade, the proxy and upper-bound shares, the unconfigured loads and the EnergyReport intervals together with the result. |
| **Validation research** | Comparing simulated with measured energy | Use the verified backend (`holoenergy check-backend` PASS at 100 Hz) and runners that refuse a dirty tree. Recompute energies from the per-tick traces. Replace proxy and grade D values with measured ones, and keep calibration and hold-out data separate. HoloEnergy does not provide a validated vehicle model. |

## What is in v0.2 (branch `feature/provenance-aware-energy-framework`)

| Area | What it does | Where |
| --- | --- | --- |
| Evidence registry | 177 records / 144 sources; grades A-D capped by the relation of a value to the simulated hardware (exact A, representative B, proxy C, user D); unknown values stay `null`/unconfigured and are reported | [`holoenergy/evidence`](holoenergy/evidence), [gaps](docs/EVIDENCE_GAPS.md) |
| Per-run evidence audit | energy share per grade, upper-bound share, proxy share, unconfigured loads, stale links (a user override of a linked value is graded D), double counting ([policy](docs/double_counting_policy.md)) | `env.energy.summary()["evidence"]`, `EnergyReport` |
| Units | explicit SI conversion; dB re 1 µPa and dBm are refused as electrical power | `holoenergy/units.py` |
| Actuator layouts | any count/orientation; 6×n configuration matrix; redistributed / pseudo-inverse / power-IRLS allocation within voltage-dependent bounds; `action_mode: wrench` | `holoenergy/allocation.py`, `actuation.py` |
| Wrench-equivalent actuation | a virtual layout (e.g. BlueROV2 Standard 6T) evaluated on HoloOcean's 8-thruster body; ticks the native clamp cannot reproduce are flagged | `actuation.backend.mapping: wrench_equivalent` |
| Profiles | `bluerov2-heavy` (simulator-exact geometry), `bluerov2-standard` (6T, proxy verticals), literature proxies `hovering-mares-like`, `torpedo-remus-like`, `torpedo-tethys-like`, `torpedo-autosub-like` (grade C, not validated vehicles), 19 components, 13 modems | `holoenergy profiles` |
| Communications | observe-only energy of DESERT activity (TX/RX/listen intervals from `holo_desert` PHY events), attached to the battery bus; verified not to change network behaviour | `holoenergy.integrations.desert`, [native runs](docs/native_runs.md) |
| Reports and CLI | `EnergyReport`, interval propagation (open sides stay open), `compare_runs`; `holoenergy profiles|evidence|validate|run|compare|audit-sensors|check-backend` | `holoenergy/report.py`, `cli.py` |
| Web application | robot and mission builders, hardware library with evidence, pre-flight check, energy-only runs, results, paired comparison, live telemetry; computes nothing itself | [quick start](docs/ui_quickstart.md), [dashboard](docs/dashboard.md) |
| Named supply rails | pack-direct or converter rails with output voltage and evidence-backed efficiency; an unknown efficiency is charged at 1.0 and reported as a lower bound | `holoenergy/models/rails.py` |
| Mission and pre-flight | phased missions (durations, prescribed thrust, component states, environment with applied/descriptive status per mode) and a scientific check before a run | `holoenergy/mission.py`, `holoenergy/preflight.py` |
| Hardware library | 44 packaged real components, modems, actuators and batteries as evidence-backed cards; energy model and HoloOcean sensor mapping are separate facts | `holoenergy/hardware.py` |

```python
from holoenergy import EnergyAwareEnv

# base_env: a reset HoloOcean environment (BlueROV2, control scheme 0, 100 Hz)
contract = {"agent_type": "BlueROV2", "agent_name": "rov0", "control_scheme": 0,
            "action_units": "force_N", "thruster_count": 8, "dt_s": 0.01}
with EnergyAwareEnv(base_env, vehicle_profile="bluerov2-standard", control_contract=contract) as env:
    state = env.step([20.0, 0, 0, 0, 0, 0])      # body wrench [Fx, Fy, Fz, Mx, My, Mz]
    report = env.energy.report()                 # energy, SOC, evidence, intervals, gaps
```

More examples (Heavy, 6T, custom 4T layout, sensor suite, compute, DESERT, custom
battery, proxy AUV) run without a simulator: `python examples/api_examples.py`.

## Final results (hardening phase, verified backend, 100 Hz)

The final experiment set was fixed before the runs ([design](docs/paper/FINAL_EXPERIMENTS.md)).
It ran from a clean commit: 36 native runs, a communication matrix with 20 seeds and
8 cross-layer strategies ([results](experiments/results/final), [figures](docs/figures/final)).
Every energy is recomputed independently from the 100 Hz traces (worst relative error 2.5e-13).
The statements below are listed, with their conditions, in the
[claim–evidence matrix](docs/paper/CLAIM_EVIDENCE_MATRIX.md). All of them are conditional on
HoloOcean's BlueROV2 body and drag, which are not a validated vehicle model.

* In head-on current, L8-HV, L6-STD and L4-H45 need the same energy (6.53 Wh over 90 s at
  0.5 m/s). This is a property of the decoupled simulated body.
* L4-2H2V needs 14 % less in head-on current but cannot hold sway or oblique current;
  L8-VEC30 needs 23 % more.
* The horizontal-thruster angle trades head-on cost against sway cost. The size of the trade-off
  depends on the drag law: the sway/head-on ratio is 1.20 with HoloOcean drag and 1.77 with the
  identified anisotropic damping.
* Published BlueROV2 resistance data would change station-keeping propulsion power to
  0.11–0.22× (Gabl et al. 2021) or 0.87–1.29× (von Benzon et al. 2022) of the HoloOcean value.
* Transit energies (0.65 / 1.76 / 5.22 Wh at 0 / 0.2 / 0.4 m/s) include Unreal's
  ground-referenced linear damping, which is 21 % of the time-mean resistance in calm water.
* Switching the payload on only at the inspection site saves 33 % (inspection suite) and
  10 % (AI suite) of mission energy.
* The acoustic modem's share of mission energy is 1.45 % as simulated (lowest published TX
  setting, RS-232, DESERT PHY). Over the published settings, interfaces and airtime bases it
  ranges from 1.1 % to 13.2 % on the direct link. It is not an upper bound.

Experiments added after the final runs (EXP11–EXP14, [commands](docs/paper/FINAL_EXPERIMENTS.md)):

* EXP11 and EXP12 are decision cases: `experiments/run_decision_case.py` (77 s mission) and
  `experiments/run_decision_case2.py` (60-minute inspection). On the 60-minute mission all three
  sonar suites pass nominally, no feasibility verdict is certified under evidence-aware or strict
  policies, and only "Ping360 uses less than either multibeam" is supported.
* EXP13, `experiments/run_trace_baseline.py`: integrating the same HoloOcean thrust with the same
  T200 curve at 14.8 V gives 0.914–0.986 of HoloEnergy's propulsion energy; at the recorded bus
  voltage the ratio is 1.000000. The baseline cannot represent payload schedules, losses or verdicts.
* EXP14, `examples/native_torpedo_cruise.py`: the coupling on HoloOcean's TorpedoAUV with a
  REMUS-derived proxy profile (coupling demonstration, grade C electrical models).

EXP11–EXP13 read the 100 Hz traces in `logs/final/full`, which are not committed: extract them
from the trace archive (`dist/holoenergy_final_traces.zip`, built by `tools/make_trace_archive.py`,
not yet published) or regenerate them.

Readiness: [final sign-off](docs/reviews/FINAL_SIGNOFF.md) (not ready for submission). Reviews:
[consolidation](docs/reviews/REVIEW_CONSOLIDATION.md).

How to run native HoloOcean and DESERT next to other simulations:
[docs/native_runs.md](docs/native_runs.md). Research status and open gaps:
[RESEARCH_STATUS](docs/RESEARCH_STATUS.md), [EVIDENCE_GAPS](docs/EVIDENCE_GAPS.md),
[paper outline](docs/paper_outline_smpat.md), [final report](docs/PROVENANCE_FRAMEWORK_FINAL_REPORT.md).

## Documentation (Italian sections below describe the v0.1 core)

Il framework collega sforzo degli attuatori, carichi elettrici, batteria,
temperatura e potenza disponibile. ROV, AUV e veicoli custom usano la stessa API;
il supporto USV dipende dal contratto di controllo del backend.

## What is HoloEnergy?

Il consumo propulsivo deriva dagli **sforzi richiesti agli attuatori**. Un veicolo
fermo che contrasta una corrente può consumare energia. HoloOcean gestisce moto,
idrodinamica, collisioni e sensori; HoloEnergy gestisce elettricità e derating.
Il package non comunica con hardware reale.

Sono disponibili L0 ideale e L1 Rint elettro-termico. Le curve T200 sono misure
del produttore; i parametri del pack e termici ancora non calibrati sono marcati
come placeholder. Nessun risultato costituisce validazione fisica del BlueROV2.

## Architecture

```mermaid
flowchart LR
    accTitle: Coupling tra controllo, HoloOcean e HoloEnergy
    accDescr: Il controller richiede sforzi; HoloEnergy limita gli sforzi secondo batteria e carichi; HoloOcean applica la dinamica e restituisce lo stato al controller.
    C[Missione e controller] --> E[Sforzo richiesto]
    E --> P[Curve elettriche attuatori]
    L[Sensori, compute, ausiliari] --> B[Batteria e temperatura]
    P --> B
    B --> A[Potenza disponibile e limiti]
    A --> F[Sforzo applicato]
    F --> H[HoloOcean: veicolo e ambiente]
    H --> C
    B --> D[Log, accounting e dashboard opzionale]
```

Massa, buoyancy, payload fisico e drag appartengono al backend dinamico.
`VehicleProfile` li descrive oppure li consegna a un adapter esplicito.
Cambiare una descrizione YAML non modifica automaticamente un asset Unreal.[^agents]

## Quick start

Python 3.10–3.13, dipendenza core: PyYAML. Dalla root del repository:

```bash
uv sync --extra dev --locked
uv run python examples/my_vehicle_energy_demo.py --steps 200
uv run python examples/my_vehicle_energy_demo.py --config configs/custom_rov.yaml
uv run python examples/my_vehicle_energy_demo.py --config configs/generic_lightweight_rov.yaml
uv run python examples/my_vehicle_energy_demo.py --config configs/generic_auv.yaml
```

Queste demo funzionano senza HoloOcean e riproducono comandi elettrici; non
simulano il moto. Installazione ordinaria: `python -m pip install .`.
Per il simulatore installare HoloOcean e i mondi seguendo la documentazione
ufficiale. Nell'ambiente Python che contiene HoloOcean installare anche HoloEnergy.

Percorsi locali. Il codice non contiene percorsi di una macchina specifica. L'app e il
lanciatore nativo leggono l'interprete Python di HoloOcean e l'eseguibile del pacchetto
da `HOLOENERGY_HOLOOCEAN_PYTHON` e `HOLOENERGY_HOLOOCEAN_BINARY`, altrimenti da
`holoenergy.local.json` nella radice del repository (ignorato da git; copiare
`holoenergy.local.example.json`). Nei log e nei report archiviati i percorsi della
macchina usata per gli esperimenti sono sostituiti da segnaposto (`<repo>`,
`<build-root>`, `<holoocean-venv>`, `<LOCALAPPDATA>/holoocean`, `<home>`, ...); gli
SHA-256 di `sources/verified_backend/archive_index.json` e del manifest delle figure
sono ricalcolati dopo la sostituzione.

```python
from holoenergy import EnergyAwareEnv

# base_env è già inizializzato/reset; il contratto descrive il suo controllo diretto.
contract = {
    "agent_name": "YOUR_AGENT",
    "action_units": "force_N",
    "thruster_count": 6,
    "dt_s": 0.05,
}
with EnergyAwareEnv(
    base_env, config_path="configs/custom_rov.yaml", control_contract=contract
) as env:
    env.energy.mark_phase("inspection")
    state = env.step([5.0] * 6)
    energy = state["Energy"]
```

Il contratto va adattato al veicolo reale del backend: non basta dichiarare sei
attuatori per trasformare un BlueROV2 nativo a otto thruster. Con HoloOcean nativo
`dt_s` deve essere al massimo 1/30 s (100 Hz verificato, vedi
[HoloOcean backend](#holoocean-backend)).

## Generic robot configuration

[configs/custom_rov.yaml](configs/custom_rov.yaml) è l'acceptance example completo:
pack LiFePO4 descrittivo 24 V / 30 Ah, sei attuatori definiti localmente in
[my_thruster.yaml](configs/my_thruster.yaml), sonar, DVL, camera, compute e acqua a
8 °C. Tutti i numeri sono **USER-SUPPLIED, demonstration configuration**.

```yaml
vehicle:
  name: MyCustomROV
battery:
  model: rint
  chemistry: LiFePO4
  capacity_Ah: 30
  nominal_voltage_V: 24
  initial_soc: 1
  max_current_A: 30
  internal_resistance_ohm: 0.08
  cutoff_voltage_V: 20
  ocv_curve: [[0, 21], [1, 26]]
actuators:
  - count: 6
    model: custom_lookup
    profile: my_thruster.yaml
components:
  - {name: sonar, model: generic_load, active_W: 18}
  - {name: dvl, model: generic_load, active_W: 7}
  - {name: onboard_computer, model: generic_load, category: compute, active_W: 25}
environment:
  water_temperature_C: 8
```

Per L1 aggiungere il blocco `thermal` esplicito del file completo. Nessun
coefficiente termico o chimico viene inventato. Gli errori di capacità, SOC,
curve, tensione, stati e identificatori duplicati vengono rifiutati.

## Built-in profiles

| Profilo | Attuatori | Batteria | Suite / status |
| --- | --- | --- | --- |
| `package:vehicles/bluerov2_heavy.yaml` | 8 T200 | L1 14.8 V, 18 Ah | Camera/Ping360; dati produttore più placeholder espliciti |
| `package:vehicles/generic_lightweight_rov.yaml` | 4 custom | L0 12 V, 120 Wh | Camera e compute; demonstration configuration |
| `package:vehicles/generic_auv.yaml` | 1 propulsore custom | L1 24 V, 30 Ah | Survey sensor, compute, modem; demonstration configuration |

Un file può contenere solo `profile: package:vehicles/bluerov2_heavy.yaml`.
La libreria organizza veicoli, batterie, attuatori, sensori, compute e ausiliari;
i profili riportano provenienza, assunzioni e dominio. I vecchi percorsi restano
validi. Non sono aggiunti profili hardware senza dati verificabili.

## Custom components

```yaml
components:
  - name: my_sensor
    category: sensors
    states: {OFF: 0, IDLE: 3, ACTIVE: {power_W: 7.2}}
  - name: my_compute
    category: compute
    power_model:
      type: lookup
      input: compute_load
      initial_value: 0.2
      points: [[0, 8], [0.5, 15], [1, 25]]
```

```python
env.energy.set_component_state("my_sensor", "IDLE")
env.energy.set_component_input("my_compute", compute_load=0.8)
```

Gli stati sono configurabili, inclusi STARTING, PINGING o TRANSMITTING quando
servono. Non occorre definirli tutti. Una curva variabile è fornita dall'utente;
gli input fuori dominio sono rifiutati. Restano disponibili startup/ping e
brownout dei profili sensore precedenti.

## Custom batteries

L0 richiede `capacity_Wh`, `nominal_voltage_V`, `initial_soc` e almeno
`max_current_A` oppure `max_power_W`. L1 richiede capacità Ah, OCV(SOC), resistenza,
cutoff, corrente massima e il modello termico; supporta mappe OCV(SOC,T),
R(SOC,T), capacità(T), limite di corrente(T) e calore reversibile opzionale.

`chemistry` accetta Li-ion, LiPo, LiFePO4, NiMH o nomi custom e descrive il pack:
non seleziona coefficienti universali. `cells.series` / `parallel` sono metadata;
un pack misurato può essere definito direttamente. Vedi
[contratti generici](docs/generic_framework.md) e
[strumenti sperimentali](docs/experimental_tooling.md).

## Custom actuators

- Misure built-in: `model: BlueRobotics_T200`.
- Tabelle dell'utente: `voltage_tables` con command, force_N, power_W e rami
  forward/reverse; interpolazione nel dominio di tensione dichiarato.
- Solo forza–potenza: `force_power_tables`, come nel file `my_thruster.yaml`;
  usare `force_N`, senza inventare un comando PWM.
- Modello Python: `register_actuator_model(name, factory)` prima di caricare la
  configurazione. Il contratto `ActuatorEnergyModel` espone il consumo; il
  distributore diretto attuale richiede anche `DirectEffortActuatorModel`.

Numero arbitrario e modelli eterogenei sono ammessi. Le interfacce lasciano spazio
a pompe/manipolatori; il loro accoppiamento dinamico richiede un adapter esplicito.

## Environment

```python
env.energy.set_environment(water_temperature_C=5)
# Solo un backend compatibile con la API pubblica, con agent_name esplicito:
env.energy.set_environment(current_mode="native", current_velocity_m_s=[0, 0.5, 0])
```

L'acqua influenza lo scambio termico e, attraverso la temperatura del pack, le
mappe configurate. Le correnti agiscono sulla dinamica/controller e quindi sugli
sforzi, senza moltiplicatori energetici. HoloOcean 2.3 documenta limitazioni per
le correnti con Fossen dynamics.[^currents] Il controllo Fossen richiede un
adapter che esponga sforzi elettricamente significativi.[^fossen]

`water_density_kg_m3` è descrittivo oppure applicato da un adapter. Il backend
nativo ispezionato non espone un setter pubblico affidabile per la densità.
Massa/volume/posizione del payload sono separati dai suoi carichi elettrici:
vedi [confini fisici e unità](docs/generic_framework.md).

## HoloOcean backend

HoloEnergy non corregge la dinamica del backend: conta l'energia degli sforzi che
il backend esegue. Per questo il backend va verificato. Con HoloOcean 2.3.0 è
verificato a runtime il percorso nativo BlueROV2 (control scheme 0,
Ocean/SimpleUnderwater).

**HoloOcean 2.3.0 ufficiale applica il drag del veicolo a 1/100 della propria
equazione SI** (newton passati a un'API di forza in kg·cm/s²), sia con corrente sia
con veicolo in moto in acqua ferma; spinte, gravità e galleggiamento sono corretti.
HoloEnergy non compensa: la correzione è una riga nel backend,
[`patches/holoocean-2.3-drag-units.patch`](patches/README.md), compilata in una build
separata di `Holodeck.exe` e verificata (rapporto applicato/atteso 1.0000000 contro
0.0100; build di controllo non patchata bit-identica a quella ufficiale; spinte,
gravità e galleggiamento invariati). Procedura di build:
[holoocean_patched_build.md](docs/holoocean_patched_build.md). L'installazione
ufficiale non viene mai modificata.

```bash
python tools/check_holoocean_backend.py                                 # package installato: ultima riga FAIL: detected ~0.01 drag scaling ...
python tools/check_holoocean_backend.py --binary <patched Holodeck.exe>  # ultima riga PASS
```

Usare `ticks_per_sec >= 30`: UE 5.3 integra al massimo 1/30 s per tick, quindi a
20 Hz la fisica avanza di 2/3 del clock. Gli esempi nativi usano 100 Hz, frequenza
verificata, e rifiutano un passo energetico più lungo di 1/30 s
([passo temporale](docs/holoocean_timestep_report.md)). Gli esempi accettano
`--holoocean-binary <Holodeck.exe>` per scegliere la build.

Sul backend corretto a 100 Hz la catena equazione del drag → forza Unreal →
accelerazione → sforzo applicato → domanda elettrica è chiusa tick per tick in
anello chiuso; station keeping, missioni, temperatura dell'acqua e payload sono
stati rieseguiti ([report del backend verificato](docs/verified_backend_report.md),
[compatibilità delle versioni](docs/holoocean_compatibility.md),
[dati](sources/verified_backend)). Esempio: station keeping in corrente di 0.5 m/s,
3.115 Wh propulsivi in 30 s sul backend corretto contro 0.011 Wh su quello
ufficiale. Questi numeri dipendono da Cd e area del simulatore e non sono
previsioni validate del veicolo reale.

La verifica del backend è un contributo secondario emerso preparando un backend
fisicamente coerente; la correzione è proposta a HoloOcean
([draft per la issue #368 e la PR](docs/holoocean_drag_issue_draft.md), non ancora
pubblicati).

## Web application

```powershell
uv run holoenergy-dashboard --runs runs --open
```

The application runs locally (loopback only) and talks to the Python package: robot and mission
documents use the same YAML schema as the files and the builder, and every number shown comes
from the same API. Sections: Overview, Robot, Mission, Run, Results, Compare, Hardware, Evidence.
Energy-only runs execute in the local Python server process; HoloOcean and HoloOcean + DESERT runs are started
by a runner and stream to the Run page. See the [5-minute quick start](docs/ui_quickstart.md); the
rendered-screen review is in [docs/ui_review](docs/ui_review/FINAL_VISUAL_REVIEW.md).

![Results of an energy-only mission](docs/ui_review/screenshots/final/results_1440.png)

## Real-time dashboard (live telemetry)

La dashboard locale è opzionale e usa solo la libreria standard Python, HTML e
Canvas. La UI si aggiorna a 4 Hz, la telemetria a 10 Hz di wall time per default;
il tick fisico rimane indipendente.

```bash
holoenergy-dashboard --port 8765 --telemetry-port 8766 --open
```

In una configurazione: `telemetry: {enabled: true, port: 8766, publish_hz: 10}`.
Oppure la demo avvia simulatore, HoloEnergy e server insieme:

```bash
python examples/realtime_energy_demo.py --backend holoocean --steps 3000 --hold-seconds 30
python examples/realtime_energy_demo.py --backend holoocean --holoocean-binary <patched Holodeck.exe> --current 0.3 --steps 6000 --hold-seconds 60
```

Aprire `http://127.0.0.1:8765/`. La demo nativa usa
[scenario riproducibile](configs/bluerov2_realtime_holoocean.json) a 100 Hz, comandi
alternati, limite simulato a 8 A, variazione della temperatura dell'acqua e
spegnimento della camera; `--current` applica una corrente nativa lungo X. Il limite
riduce realmente le azioni inviate a HoloOcean (verificato sulla build patchata:
6000 passi, 0 messaggi di telemetria persi). `--backend synthetic` verifica la UI
senza dinamica nativa.

(Le schermate del monitor precedente in `docs/screenshots/` mostrano la vecchia pagina; la telemetria ora appare nel pannello *Live* della pagina Run.)

Vedi [dashboard e ciclo di vita](docs/dashboard.md) per campi, grafici, refresh,
disconnessione, reset, shutdown e overhead misurato.

## Logging

Ogni stato contiene `Energy`: SOC, V, I, potenze, temperature, azioni richieste e
applicate, limiti, componenti, cumulative Wh e, se disponibili, moto/depth.
Log CSV/JSONL, sidecar con configurazione risolta, commit, versioni, scenario,
profili, hash, seed e placeholder; summary JSON/CSV alla chiusura.

```python
env.energy.mark_phase("station_keeping")
summary = env.energy.summary()
env.energy.export_summary("logs/mission_summary.json")
env.energy.export_summary("logs/mission_summary.csv")
```

Terminal Wh = propulsione + sensori + compute + ausiliari + convertitori.
OCV work = terminal Wh + perdite interne della batteria. Le percentuali del
summary usano questo secondo totale. Le stime di endurance istantanea e su media
mobile sono etichettate e non prevedono con certezza il completamento missione.

## Validation

```bash
uv run pytest -q
uv run ruff check holoenergy examples tools tests
uv run ruff format --check holoenergy examples tools tests
uv run python tools/import_t200.py
python examples/verify_holoocean_integration.py --backend holoocean --steps 300 --output-dir logs/generic_native
python examples/native_station_keeping.py --steps 3000 --output-dir logs/generic_currents
uv run python examples/generic_scenarios.py --steps 600 --output-dir logs/generic_scenarios
python tools/benchmark_energy.py --backend holoocean --steps 300 --trials 3 --output-dir logs/generic_benchmark
```

I comandi con HoloOcean richiedono il suo ambiente Python. Verifiche native del
backend (simulatore reale, separate dai test unitari):

```bash
python tools/check_holoocean_backend.py [--binary <Holodeck.exe>]
python examples/verify_holoocean_drag_units.py --source-dir <checkout> [--binary <Holodeck.exe>] [--case-set autodrag]
python tools/audit_holoocean_timestep.py --source-dir <checkout> [--binary <Holodeck.exe>] --drag-stability
python examples/native_current_energy_study.py --backend holoocean --holoocean-binary <patched Holodeck.exe>
python tools/verify_energy_chain.py --run-dir <study output> --report <label>_report.json --source-dir <checkout> --output <json>
python tools/archive_verified_backend.py
```

La CI verifica Python 3.10–3.13 su Linux/Windows, importer, build e risorse della
wheel installata; Unreal/GPU rimangono verifiche manuali (suite nativa 29/29 PASS
sulla build patchata, archiviata in [sources/verified_backend](sources/verified_backend)).
Sensitivity/Monte Carlo, calibrazione, importazione mappe e valutazione dati reali
restano in `holoenergy-study`; la sensibilità ha senso solo dopo la calibrazione.

**Stato della validazione:** nessuna validazione fisica del BlueROV2. Il
[protocollo](docs/validation_protocol_bluerov2.md) e la struttura
[`experiments/`](experiments/README.md) sono pronti per i run di calibrazione e
validazione (mai attivare il veicolo fuori dall'acqua né i thruster a secco); il
repository non contiene dati reali. Vedi anche [verifiche v0.1](docs/verification.md),
[framework generico](docs/generic_framework_report.md) e
[backend verificato](docs/verified_backend_report.md).

## Scientific model

I modelli distinguono MEASURED, DATASHEET, LITERATURE, USER-SUPPLIED, PLACEHOLDER
e DERIVED. Il registro [scientific_sources.md](docs/scientific_sources.md)
descrive equazioni, fonti, domini, semplificazioni e calibrazione necessaria.
L0 è accounting ideale; L1 è un equivalente Rint medio del pack con bilancio
termico a un nodo. Nessuna nuova fisica hydrodinamica è aggiunta al layer energia.

## Known limitations

v0.2 limitations, in English (details in [RESEARCH_STATUS](docs/RESEARCH_STATUS.md)):

* No physical validation of any vehicle. HoloOcean's BlueROV2 hydrodynamics are
  verified as implemented, not validated; the available external references disagree
  by a factor of 3-4.
* T200 power comes from static (bollard) manufacturer tables; no published data cover
  thrust/power at advance speed, so inflow effects are not modelled.
* BlueROV2 pack OCV-SOC curve and thermal parameters are placeholders (grade D); the
  pack resistance is a cell-derived proxy (C). No universal temperature or pressure
  correction is applied.
* DESERT source levels (dB re 1 µPa) are network parameters and are not mapped to modem
  electrical power; modem energy uses per-state datasheet power, often maxima.
* Proxy vehicle profiles apply literature energy models to generic HoloOcean bodies;
  they are not models of the named vehicles.
* Wrench-equivalent layouts keep the native body's mass and drag; ticks where the native
  clamp cannot reproduce the virtual wrench are flagged and their energy is not
  comparable.


Un agente, un pack, scarica unidirezionale e controllo diretto degli attuatori.
Un controller di alto livello/Fossen deve fornire un adapter esplicito. Il
profilo energia non modifica automaticamente massa/drag/buoyancy Unreal.
Con HoloOcean 2.3.0 ufficiale il drag è 0.01× l'equazione SI
([audit](docs/holoocean_drag_units_report.md)): risultati con correnti o veicolo in
moto su quel backend sono solo prove di coupling software; usare la build patchata
([compatibilità](docs/holoocean_compatibility.md)). Altri agenti, Fossen, `develop`
e versioni diverse dalla 2.3.0 non sono verificati. Il payload fisico non è
simulato dal backend nativo. La capacità residua L1 è un limite superiore di
lavoro OCV; cutoff sotto carico può ridurre l'energia utilizzabile.

Profili sintetici, OCV/R BlueROV2, scambio termico, hotel e conversioni richiedono
dati sperimentali. Multi-pack, aging, L2, planner, CFD e BMS completo restano
estensioni future. Licenza MIT; [NOTICE](NOTICE) distingue i dati del produttore.
[CITATION.cff](CITATION.cff) e [CONTRIBUTING.md](CONTRIBUTING.md) restano validi.
Il tag stabile `v0.1.0` rimane invariato. Release `v0.2.0` (2026-11-12): framework
provenance-aware, vedi il [report finale](docs/PROVENANCE_FRAMEWORK_FINAL_REPORT.md).

[^agents]: [HoloOcean 2.3 agent API](https://byu-holoocean.github.io/holoocean-docs/v2.3.0/holoocean/agents.html).
[^currents]: [HoloOcean 2.3 ocean currents](https://byu-holoocean.github.io/holoocean-docs/v2.3.0/agents/docs/currents.html).
[^fossen]: [HoloOcean 2.3 Fossen dynamics](https://byu-holoocean.github.io/holoocean-docs/v2.3.0/agents/docs/fossen-based-dynamics.html).
