import { spawnSync } from 'node:child_process'
export function python(args) {
  const commands =
    process.platform === 'win32' ? [['py', '-3'], ['python'], ['python3']] : [['python3'], ['python']]
  for (const [bin, ...flags] of commands) {
    const r = spawnSync(bin, [...flags, ...args], { encoding: 'utf8' })
    if (r.error?.code === 'ENOENT') continue
    if (r.status !== 0) throw r.error ?? new Error(r.stderr || bin + ' failed')
    return r.stdout
  }
  throw new Error('Python 3 is required')
}
