package dev.deskclaw.app;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    static {
        System.loadLibrary("native-lib");
        System.loadLibrary("node");
    }

    public static boolean startedNodeAlready = false;

    @Override
    protected void onCreate(android.os.Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (!startedNodeAlready) {
            startedNodeAlready = true;
            new Thread(() -> {
                startNodeWithArguments(new String[] {
                    "node",
                    "-e",
                    "const http = require('http');" +
                    "const server = http.createServer(async (req, res) => {" +
                    "  if (req.url === '/health') { res.writeHead(200, {'content-type':'application/json'}); return res.end(JSON.stringify({ok:true, versions: process.versions})); }" +
                    "  res.writeHead(404, {'content-type':'application/json'}); return res.end(JSON.stringify({ok:false, error:'not_found'}));" +
                    "});" +
                    "server.listen(8765, '127.0.0.1');"
                });
            }).start();
        }
    }

    public native Integer startNodeWithArguments(String[] arguments);
}
