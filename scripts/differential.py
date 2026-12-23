"""Run the original simulator read-only without generating plots or evidence."""
import json
import sys
from pathlib import Path
root = Path(sys.argv[1])
sys.path.insert(0, str(root / "python-simu"))
from run import run
expected = json.loads(Path("data/reference.json").read_text())
actual = run(json.loads((root / "experiments/five_switch.json").read_text()))
if json.loads(json.dumps(actual)) != expected["python"]:
    raise ValueError("Recomputed Python results differ from committed evidence")
print("All six fresh Python timelines and snapshots match")
