// Test-only oracle. Enumerate the entire legal 6x6 grid space one square
// at a time. This imports no engine, generator, solver or hint code.
export function gridIndex() {
  const grid = Array(36).fill(0)
  const lines = Array.from({length:12},()=>[0,0,0])
  const sunAt = Array(36).fill(0n)
  const masks = new Map()
  let bit = 1n
  function visit(i) {
    if (i === 36) {
      masks.set(grid.join(''),bit)
      for (let j=0;j<36;j++) if(grid[j]===1) sunAt[j] |= bit
      bit <<= 1n
      return
    }
    const r=Math.floor(i/6)
    const c=i%6
    for(const v of [1,2]) {
      if (lines[r][v]===3 || lines[c+6][v]===3) continue
      if (r>=2 && v===grid[i-6] && v===grid[i-12]) continue
      if (c>=2 && v===grid[i-1] && v===grid[i-2]) continue
      lines[r][v]++
      lines[c+6][v]++
      grid[i]=v
      visit(i+1)
      lines[r][v]--
      lines[c+6][v]--
    }
  }
  visit(0)
  const all = bit-1n
  const moonAt = sunAt.map(x=>all^x)
  return {
    total: masks.size,
    matches({givens,edges}) {
      let possible = all
      for (let i=0;i<36;i++) {
        if (givens[i]===1) possible &= sunAt[i]
        if (givens[i]===2) possible &= moonAt[i]
      }
      for(const {a,b,same} of edges) {
        const differ = sunAt[a]^sunAt[b]
        possible &= same ? all^differ : differ
      }
      return possible
    },
    exact(answer) {return masks.get(answer.join(''))},
  }
}
