package com.game11.hub;

import com.sun.net.httpserver.HttpServer;
import java.io.*;
import java.net.*;
import java.nio.file.Files;
import java.util.*;
import java.util.concurrent.atomic.AtomicReference;

// Desktop JDK regression for the same downloader compiled into the Android app.
public class ResourceResumeCheck {
    public static void main(String[] args) throws Exception {
        File root = Files.createTempDirectory("lama-resume").toFile();
        File file = new File(root, "asset"), part = new File(root, "asset.part");
        byte[] data = new byte[200000];
        new Random(17).nextBytes(data);
        Files.write(part.toPath(), data);
        String hash = ResourceFiles.hash(part);
        Files.delete(part.toPath());
        List<String> requests = Collections.synchronizedList(new ArrayList<>());
        AtomicReference<String> mode = new AtomicReference<>("interrupt");
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            String range = exchange.getRequestHeaders().getFirst("Range");
            requests.add(range == null ? "full" : range);
            String action = mode.get();
            int from = range == null || action.equals("ignore") ? 0 : Integer.parseInt(range.substring(6, range.length()-1));
            int length = action.equals("interrupt") ? 12345 : data.length-from;
            if (from > 0) exchange.getResponseHeaders().set("Content-Range",
                "bytes " + (action.equals("bad") ? 9 : from) + "-199999/200000");
            exchange.sendResponseHeaders(from == 0 ? 200 : 206, length);
            try (OutputStream out = exchange.getResponseBody()) { out.write(data,from,length); }
        });
        server.start();
        try {
            URL url = new URL("http://127.0.0.1:"+server.getAddress().getPort()+"/");
            long[] progress = {0};
            ResourceFiles.Progress update = n -> progress[0] = n;
            try {
                ResourceFiles.download(url,file,data.length,hash,update);
                throw new AssertionError("Short transfer accepted");
            } catch (EOFException expected) {}
            if (file.exists() || part.length()!=12345 || ResourceFiles.pendingBytes(file,data.length)!=187655) throw new AssertionError();
            mode.set("resume");
            ResourceFiles.download(url,file,data.length,hash,update);
            if (!requests.equals(List.of("full","bytes=12345-")) || progress[0]!=data.length ||
                !ResourceFiles.valid(file,data.length,hash)) throw new AssertionError(requests);
            Files.delete(file.toPath());
            for (String action : List.of("bad","corrupt","ignore","complete")) {
                mode.set(action);
                byte[] prefix = Arrays.copyOf(data,action.equals("complete") ? data.length : 100);
                if (action.equals("corrupt")) prefix[0]++;
                Files.write(part.toPath(),prefix);
                try {
                    ResourceFiles.download(url,file,data.length,hash,update);
                    if (action.equals("bad") || action.equals("corrupt") || !ResourceFiles.valid(file,data.length,hash)) throw new AssertionError(action);
                    Files.delete(file.toPath());
                } catch (IOException error) {
                    if (!action.equals("bad") && !action.equals("corrupt")) throw error;
                    if (file.exists() || part.exists()) throw new AssertionError(action);
                }
            }
            if(requests.size()!=5)throw new AssertionError(requests);
            System.out.println("PASS interruption, range resume, bad range, corrupt prefix, full fallback, offline verified completion: "+requests);
        } finally { server.stop(0); }
    }
}
