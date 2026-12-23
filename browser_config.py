from pathlib import Path

edge = Path("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe")
edge_path = str(edge) if edge.is_file() else None
