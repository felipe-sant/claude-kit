const fs = require('node:fs')
const tty = require('node:tty')

const redirected = process.env.FAKE_TERMINAL_REDIRECTED_FD

tty.isatty = (fd) => String(fd) !== redirected

let busyReads = Number(process.env.FAKE_TERMINAL_BUSY_READS || 0)
const readSync = fs.readSync

fs.readSync = (fd, ...rest) => {
  if (fd === 0 && busyReads > 0) {
    busyReads -= 1
    throw Object.assign(new Error('EAGAIN'), { code: 'EAGAIN' })
  }
  return readSync(fd, ...rest)
}
