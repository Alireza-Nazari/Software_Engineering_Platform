function double(value: number): number {
  return value + value;
}

function batch(size: number): number {
  let total = 0;
  for (let i = 0; i < size; i += 1) {
    total += double(i);
  }
  return total;
}

let checksum = 0;
for (let pass = 0; pass < 200; pass += 1) {
  checksum += batch(10000);
}
console.log("checksum:", checksum);
console.log("fraction:", double(1.5));
