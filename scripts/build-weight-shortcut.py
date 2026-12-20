#!/usr/bin/env python3
"""Baut den iOS-Kurzbefehl „Gewicht loggen" als signierte .shortcut-Datei.

    python3 scripts/build-weight-shortcut.py [--url https://…/api/weight]

Ergebnis: docs/shortcuts/Gewicht loggen.shortcut — per AirDrop oder iCloud
Drive aufs iPhone, antippen, importieren. Beim Import fragt Kurzbefehle nach
dem Token (WEIGHT_INGEST_TOKEN); er landet nur auf dem Gerät, nie in dieser
Datei.

Warum es den alten Kurzbefehl ersetzt: „Inhalte von URL abrufen" schickt
standardmäßig einen GET ohne Header — die Route verlangt aber POST,
`Authorization: Bearer <Token>` und einen JSON-Body. Daher das „Unauthorized".

Ablauf im Kurzbefehl:
  1. Text „Bearer <Token>"        (Import-Frage füllt den Token ein)
  2. Nach Zahl fragen              „Gewicht in kg"
  3. Inhalte von URL abrufen       POST, Header + JSON {"weight": <Eingabe>}
  4. Wörterbuchwert „message"      menschenlesbare Antwort der Route
  5. Wenn „message" einen Wert hat → Mitteilung message
     Sonst                         → Mitteilung mit der Roh-Antwort
"""

from __future__ import annotations

import argparse
import os
import plistlib
import subprocess
import tempfile
import uuid

OBJ = "\ufffc"  # Platzhalter-Zeichen für eine eingebettete Variable


def uid() -> str:
    return str(uuid.uuid4()).upper()


def output_ref(action_uuid: str, name: str) -> dict:
    return {"Type": "ActionOutput", "OutputUUID": action_uuid, "OutputName": name}


def token_string(prefix: str, ref: dict | None = None, suffix: str = "") -> dict:
    """Text mit optional genau einer eingebetteten Variable."""
    if ref is None:
        return {"Value": {"string": prefix}, "WFSerializationType": "WFTextTokenString"}
    return {
        "Value": {
            "string": f"{prefix}{OBJ}{suffix}",
            "attachmentsByRange": {f"{{{len(prefix)}, 1}}": ref},
        },
        "WFSerializationType": "WFTextTokenString",
    }


def attachment(ref: dict) -> dict:
    return {"Value": ref, "WFSerializationType": "WFTextTokenAttachment"}


def dict_field(key: str, value: dict) -> dict:
    return {
        "WFItemType": 0,  # Text — die Route akzeptiert auch „78,4"
        "WFKey": token_string(key),
        "WFValue": value,
    }


def build(url: str) -> dict:
    text_id, ask_id, http_id, msg_id, if_group = uid(), uid(), uid(), uid(), uid()

    actions = [
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.gettext",
            "WFWorkflowActionParameters": {
                "UUID": text_id,
                "WFTextActionText": "Bearer DEIN_TOKEN",
            },
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.ask",
            "WFWorkflowActionParameters": {
                "UUID": ask_id,
                "WFAskActionPrompt": "Gewicht in kg",
                "WFInputType": "Number",
                "WFAllowsDecimalNumbers": True,
            },
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.downloadurl",
            "WFWorkflowActionParameters": {
                "UUID": http_id,
                "WFURL": url,
                "WFHTTPMethod": "POST",
                "ShowHeaders": True,
                "WFHTTPHeaders": {
                    "Value": {
                        "WFDictionaryFieldValueItems": [
                            dict_field(
                                "Authorization",
                                token_string("", output_ref(text_id, "Text")),
                            )
                        ]
                    },
                    "WFSerializationType": "WFDictionaryFieldValue",
                },
                "WFHTTPBodyType": "JSON",
                "WFJSONValues": {
                    "Value": {
                        "WFDictionaryFieldValueItems": [
                            dict_field(
                                "weight",
                                token_string("", output_ref(ask_id, "Bereitgestellte Eingabe")),
                            )
                        ]
                    },
                    "WFSerializationType": "WFDictionaryFieldValue",
                },
            },
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.getvalueforkey",
            "WFWorkflowActionParameters": {
                "UUID": msg_id,
                "WFDictionaryKey": "message",
                "WFInput": attachment(output_ref(http_id, "Inhalt der URL")),
            },
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.conditional",
            "WFWorkflowActionParameters": {
                "GroupingIdentifier": if_group,
                "WFControlFlowMode": 0,
                "WFCondition": 100,  # „hat einen Wert"
                "WFInput": {
                    "Type": "Variable",
                    "Variable": attachment(output_ref(msg_id, "Wörterbuchwert")),
                },
            },
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.notification",
            "WFWorkflowActionParameters": {
                "WFNotificationActionTitle": "HealthOS",
                "WFNotificationActionBody": token_string("", output_ref(msg_id, "Wörterbuchwert")),
                "WFNotificationActionSound": False,
            },
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.conditional",
            "WFWorkflowActionParameters": {
                "GroupingIdentifier": if_group,
                "WFControlFlowMode": 1,
            },
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.notification",
            "WFWorkflowActionParameters": {
                "WFNotificationActionTitle": "HealthOS",
                "WFNotificationActionBody": token_string("", output_ref(http_id, "Inhalt der URL")),
            },
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.conditional",
            "WFWorkflowActionParameters": {
                "GroupingIdentifier": if_group,
                "WFControlFlowMode": 2,
            },
        },
    ]

    return {
        "WFWorkflowMinimumClientVersion": 900,
        "WFWorkflowMinimumClientVersionString": "900",
        "WFWorkflowClientVersion": "2605.0.5",
        "WFWorkflowIcon": {
            "WFWorkflowIconStartColor": 4282601983,  # Blau
            "WFWorkflowIconGlyphNumber": 61440,
        },
        "WFWorkflowTypes": ["Watch"],
        "WFWorkflowInputContentItemClasses": [],
        "WFWorkflowOutputContentItemClasses": [],
        "WFWorkflowHasShortcutInputVariables": False,
        "WFWorkflowImportQuestions": [
            {
                "ActionIndex": 0,
                "Category": "Parameter",
                "ParameterKey": "WFTextActionText",
                "Text": "Hinter „Bearer “ deinen WEIGHT_INGEST_TOKEN eintragen (Vercel → Settings → Environment Variables).",
                "DefaultValue": "Bearer ",
            }
        ],
        "WFWorkflowActions": actions,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="https://health-os-nine.vercel.app/api/weight")
    parser.add_argument("--out", default="docs/shortcuts/Gewicht loggen.shortcut")
    args = parser.parse_args()

    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        raw = os.path.join(tmp, "unsigned.shortcut")
        with open(raw, "wb") as f:
            plistlib.dump(build(args.url), f, fmt=plistlib.FMT_BINARY)
        # Unsignierte Kurzbefehle lassen sich auf iOS nicht mehr importieren.
        subprocess.run(
            ["shortcuts", "sign", "--mode", "anyone", "--input", raw, "--output", args.out],
            check=True,
        )
    print(f"✓ {args.out}")


if __name__ == "__main__":
    main()
