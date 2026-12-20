"""Rebuild the exact ordered semester splits without reformatting source rows."""
from hashlib import sha256
from pathlib import Path

from sklearn.model_selection import train_test_split

ROOT = Path(__file__).resolve().parent
DIGESTS = {
    "diabetes_dataset.csv": "90496b42376ab5c4e112cbf646c26c4f02a573f18407af75a4c88f8d999f5a07",
    "train_diabetes.csv": "9813c10c00b6f54211652c1994c04a5356536949fdc24062d3c81042f8234084",
    "test_diabetes.csv": "db36f9e756f4e10c45df5ce09abc70bc0512b4df31bdd2451bab943678bfb779",
}


def verify(name: str, data: bytes) -> None:
    if sha256(data).hexdigest() != DIGESTS[name]:
        raise ValueError(f"Unexpected content or row order in {name}")


def prepare() -> None:
    source = (ROOT / "diabetes_dataset.csv").read_bytes()
    verify("diabetes_dataset.csv", source)
    header, *rows = source.splitlines(keepends=True)
    labels = [int(row.rsplit(b",", 1)[1]) for row in rows]
    parts = train_test_split(range(len(rows)), stratify=labels, test_size=0.2, random_state=42)
    for name, indices in zip(("train_diabetes.csv", "test_diabetes.csv"), parts):
        data = header + b"".join(rows[i] for i in indices)
        verify(name, data)
        (ROOT / name).write_bytes(data)
        print(f"{name} verified ({len(indices)} rows)")


if __name__ == "__main__":
    prepare()
