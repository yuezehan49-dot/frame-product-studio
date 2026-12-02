// Keep the API key out of shell history, files, command arguments, and client bundles.
export async function readSecret() {
  if (process.env.DIFY_API_KEY) return process.env.DIFY_API_KEY;
  if (!process.stdin.isTTY) throw new Error('请设置服务端 DIFY_API_KEY，或在终端运行 npm run dev。');
  process.stdout.write('Dify API Key（输入隐藏，仅保存在本次进程内）: ');
  process.stdin.setRawMode(true);
  process.stdin.resume();
  return await new Promise((resolve, reject) => {
    let value = '';
    function onData(buffer) {
      for (const char of buffer.toString()) {
        if (char === '\u0003') process.exit(130);
        if (char === '\r' || char === '\n') {
          process.stdin.off('data', onData);
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdout.write('\n');
          const key = value.trim().replace(/^<|>$/g, '');
          return key ? resolve(key) : reject(new Error('API Key 不能为空。'));
        }
        if (char === '\u007f') value = value.slice(0, -1);
        else value += char;
      }
    }
    process.stdin.on('data', onData);
  });
}
