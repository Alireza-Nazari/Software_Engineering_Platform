import csv
from io import StringIO

SAMPLE = """key,partition,operation,requests,work_ms
launch,0,read,90,90
guide,1,read,10,10
sale,2,write,10,80
help,3,read,10,10
"""

def report(sample: str) -> list[str]:
    requests = [0] * 4
    work = [0] * 4
    for row in csv.DictReader(StringIO(sample)):
        partition = int(row["partition"])
        requests[partition] += int(row["requests"])
        work[partition] += int(row["work_ms"])
    return [
        f"P{i}: requests={requests[i]} work_ms={work[i]} utilization={work[i] / 100:.2f}"
        for i in range(4)
    ]

for line in report(SAMPLE):
    print(line)
