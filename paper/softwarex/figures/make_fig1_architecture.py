"""Fig. 1 of the SoftwareX manuscript: architecture of HoloEnergy.

Writes fig1_architecture.pdf (vector, fonts embedded; the file to submit) and a 300 dpi
fig1_architecture.png preview next to this script. Sized for full page width (7.4 in); the
smallest text is 7 pt. Requires matplotlib.

Usage: python paper/softwarex/figures/make_fig1_architecture.py
"""

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch  # noqa: E402

OUT = Path(__file__).resolve().parent
INPUT = "#e8eef6"
CORE = "#f3f3f3"
EXTERNAL = "#fbeee0"
OUTPUT = "#e9f3ea"
EDGE = "#333333"
TITLE_PT = 8.0
BODY_PT = 7.0
LABEL = {"fontsize": 7.0, "style": "italic"}
STYLE = "round,pad=0.004,rounding_size=0.012"


def box(ax, x, y, w, h, title, body="", color=INPUT, title_pt=TITLE_PT):
    """A rounded box with a bold title at the top and the body text below it."""
    ax.add_patch(
        FancyBboxPatch((x, y), w, h, boxstyle=STYLE, linewidth=0.8, edgecolor=EDGE, facecolor=color)
    )
    ax.text(x + w / 2, y + h - 0.016, title, ha="center", va="top", fontsize=title_pt,
            fontweight="bold")  # fmt: skip
    if body:
        ax.text(x + w / 2, y + h - 0.048, body, ha="center", va="top", fontsize=BODY_PT,
                linespacing=1.2)  # fmt: skip


def arrow(ax, start, end, label="", offset=(0.0, 0.006), shrink_start=1):
    ax.add_patch(
        FancyArrowPatch(
            start,
            end,
            arrowstyle="-|>",
            mutation_scale=9,
            linewidth=0.9,
            color=EDGE,
            shrinkA=shrink_start,
            shrinkB=1,
        )  # fmt: skip
    )
    if label:
        mx, my = (start[0] + end[0]) / 2 + offset[0], (start[1] + end[1]) / 2 + offset[1]
        ax.text(mx, my, label, ha="center", va="bottom", **LABEL)


def inputs(ax):
    box(ax, 0.01, 0.78, 0.205, 0.17, "Mission plan",
        "phases: objective,\ntransition, component\nstates; four benchmark\n"
        "scenarios; manual piloting")  # fmt: skip
    box(ax, 0.01, 0.525, 0.205, 0.225, "Robot profile",
        "actuators: position,\ndirection, thruster table\ncomponents: power\n"
        "states, supply rail\nbattery: energy bucket\n(L0) or equivalent\ncircuit (L1)")  # fmt: skip
    box(ax, 0.01, 0.27, 0.205, 0.225, "Evidence registry",
        "hardware library (63 items)\nrecords: value, range\nor null; grade capped\n"
        "by relation: A exact,\nB representative,\nC proxy, D user-supplied\n"
        "or unsupported")  # fmt: skip


def core(ax):
    box(ax, 0.29, 0.835, 0.40, 0.115, "Native execution (holoenergy.native)",
        "plan executor, wrench controller or manual axes;\n"
        "runner process with a fresh simulator instance", color=CORE)  # fmt: skip
    box(ax, 0.29, 0.30, 0.40, 0.485, "Energy core, every 100 Hz tick", color=CORE)
    steps = [
        ("Allocation of the requested wrench", "force bounds at the present pack voltage"),
        ("Electrical power", "thruster tables at terminal voltage; device states"),
        ("Rails and battery", "converter losses; current, voltage, charge"),
        ("Power manager", "one derating factor for all actuators"),
    ]
    top, height, gap = 0.725, 0.072, 0.025
    for i, (title, body) in enumerate(steps):
        y = top - i * (height + gap) - height
        box(ax, 0.305, y, 0.37, height, title, body, color="white", title_pt=7.5)
        if i:
            arrow(ax, (0.49, y + height + gap), (0.49, y + height))


def externals(ax):
    box(ax, 0.75, 0.60, 0.23, 0.16, "DESERT Underwater 4.0",
        "through holo_desert;\nphysical-layer events\n(transmit, receive) observed\n"
        "by the modem energy adapter", color=EXTERNAL)  # fmt: skip
    box(ax, 0.75, 0.32, 0.23, 0.14, "HoloOcean 2.3.0",
        "drag-units patch, verified\nby the backend check;\nvehicle dynamics, currents",
        color=EXTERNAL)  # fmt: skip


def outputs(ax):
    box(ax, 0.29, 0.04, 0.40, 0.16, "Report",
        "energy by category, device, actuator and phase;\n"
        "evidence shares; intervals with open sides;\nverdicts; commit and hash provenance",
        color=OUTPUT)  # fmt: skip
    box(
        ax,
        0.75,
        0.04,
        0.23,
        0.16,
        "Interfaces",
        "web application (holds no\nenergy model); Python API;\ncommand line",
        color=OUTPUT,
    )
    legend = [(INPUT, "inputs"), (CORE, "HoloEnergy"), (EXTERNAL, "external simulators"),
              (OUTPUT, "outputs")]  # fmt: skip
    for i, (color, name) in enumerate(legend):
        y = 0.185 - i * 0.045
        ax.add_patch(FancyBboxPatch((0.02, y), 0.03, 0.026, boxstyle="round,pad=0.002",
                                    linewidth=0.6, edgecolor=EDGE, facecolor=color))  # fmt: skip
        ax.text(0.06, y + 0.013, name, ha="left", va="center", fontsize=BODY_PT)


def flows(ax):
    arrow(ax, (0.215, 0.88), (0.29, 0.88), "phases")
    arrow(ax, (0.215, 0.64), (0.29, 0.64), "model")
    arrow(ax, (0.215, 0.38), (0.29, 0.38), "evidence")
    arrow(ax, (0.49, 0.835), (0.49, 0.785), "requested wrench", offset=(0.085, -0.016))
    arrow(ax, (0.675, 0.398), (0.75, 0.398))
    ax.text(0.72, 0.388, "derated\nforces", ha="center", va="top", **LABEL)
    arrow(ax, (0.87, 0.46), (0.87, 0.60), "vehicle pose", offset=(0.06, -0.012))
    arrow(ax, (0.75, 0.63), (0.675, 0.495))
    ax.text(0.72, 0.625, "modem\nenergy,\nEq. (2)", ha="center", va="bottom", **LABEL)
    ax.plot([0.98, 0.99, 0.99, 0.72], [0.39, 0.39, 0.90, 0.90], color=EDGE, linewidth=0.9)
    arrow(ax, (0.72, 0.90), (0.69, 0.90), shrink_start=0)
    ax.text(0.84, 0.905, "pose, velocity", ha="center", va="bottom", **LABEL)
    arrow(ax, (0.49, 0.30), (0.49, 0.20))
    arrow(ax, (0.69, 0.12), (0.75, 0.12))


def draw():
    fig = plt.figure(figsize=(7.4, 5.2))
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")
    inputs(ax)
    core(ax)
    externals(ax)
    outputs(ax)
    flows(ax)
    return fig


def main():
    plt.rcParams.update({"pdf.fonttype": 42, "font.family": "DejaVu Sans"})
    fig = draw()
    fig.savefig(OUT / "fig1_architecture.pdf")
    fig.savefig(OUT / "fig1_architecture.png", dpi=300)
    plt.close(fig)


if __name__ == "__main__":
    main()
