package com.game11.hub;

import java.io.*;
import java.net.*;
import java.security.MessageDigest;

final class ResourceFiles {
    interface Progress { void update(long bytes); }
    static File resolve(File root, String path) throws IOException {
        if (!path.matches("(audio|cards|images|models|games)/[A-Za-z0-9_./ -]+") || path.contains(".."))
            throw new IOException("Invalid asset path");
        File file = new File(root, path).getCanonicalFile();
        if (!file.getPath().startsWith(root.getCanonicalPath() + File.separator)) throw new IOException("Asset escaped cache");
        return file;
    }
    // Stream the verified parts in build order, without copying a second full scene into memory.
    static InputStream openParts(File root, String[] paths) throws IOException {
        java.util.List<InputStream> inputs = new java.util.ArrayList<>();
        try {
            for (String path : paths) inputs.add(new FileInputStream(resolve(root, path)));
            return new SequenceInputStream(java.util.Collections.enumeration(inputs));
        } catch (IOException failure) {
            for (InputStream input : inputs) {
                try { input.close(); } catch (IOException error) { failure.addSuppressed(error); }
            }
            throw failure;
        }
    }
    static String hash(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream input = new FileInputStream(file)) {
            byte[] buffer = new byte[65536]; int n;
            while ((n = input.read(buffer)) != -1) digest.update(buffer, 0, n);
        }
        StringBuilder text = new StringBuilder();
        for (byte b : digest.digest()) text.append(String.format("%02x", b & 255));
        return text.toString();
    }
    static boolean valid(File file, long size, String sha) throws Exception {
        return file.isFile() && file.length() == size && hash(file).equals(sha);
    }
    static boolean reuse(File current, String path, long size, String sha) throws Exception {
        File[] versions = current.getParentFile().listFiles(File::isDirectory);
        if (versions == null) return false;
        java.util.Arrays.sort(versions, (a,b) -> Long.compare(b.lastModified(), a.lastModified()));
        File target = resolve(current,path);
        for (File previous : versions) {
            if (previous.equals(current)) continue;
            File source = resolve(previous,path);
            if (!valid(source,size,sha)) continue;
            if (!target.getParentFile().isDirectory() && !target.getParentFile().mkdirs()) throw new IOException("Cannot reuse asset");
            File part = new File(target.getPath()+".part");
            try (InputStream input = new FileInputStream(source); FileOutputStream output = new FileOutputStream(part)) {
                byte[] buffer = new byte[65536]; int n;
                while ((n=input.read(buffer))!=-1) output.write(buffer,0,n);
                output.getFD().sync();
            }
            if (!valid(part,size,sha) || !part.renameTo(target)) { part.delete(); throw new IOException("Cannot install reused asset"); }
            return true;
        }
        return false;
    }
    static long pendingBytes(File file, long size) {
        long partial = new File(file.getPath() + ".part").length();
        return partial < size ? size - partial : size;
    }
    static void download(URL url, File file, long size, String sha, Progress progress) throws Exception {
        if (!sha.matches("[a-f0-9]{64}") || size < 0 || size > 64L * 1024 * 1024) throw new IOException("Invalid asset metadata");
        if (!file.getParentFile().isDirectory() && !file.getParentFile().mkdirs()) throw new IOException("Cannot create resource folder");
        File part = new File(file.getPath() + ".part");
        // A retry can follow a process exit between sync and atomic installation.
        if (valid(part, size, sha)) {
            if (!part.renameTo(file)) throw new IOException("Cannot install verified resource");
            return;
        }
        long offset = size - pendingBytes(file, size);
        HttpURLConnection connection = (HttpURLConnection) url.openConnection();
        connection.setInstanceFollowRedirects(false);
        connection.setConnectTimeout(20000);
        connection.setReadTimeout(30000);
        connection.setRequestProperty("Accept-Encoding", "identity");
        if (offset > 0) connection.setRequestProperty("Range", "bytes=" + offset + "-");
        try {
            int status = connection.getResponseCode();
            if (status == 200) {
                offset = 0; // A full response replaces the prefix.
            } else if (status == 206 && offset > 0) {
                String expected = "bytes " + offset + "-" + (size - 1) + "/" + size;
                if (!expected.equals(connection.getHeaderField("Content-Range"))) {
                    part.delete();
                    throw new IOException("Unexpected resource range");
                }
            } else {
                if (status == 416) part.delete();
                throw new IOException("Download HTTP " + status);
            }
            long received = offset;
            try (InputStream input = connection.getInputStream(); FileOutputStream output = new FileOutputStream(part, offset > 0)) {
                byte[] buffer = new byte[65536]; int n;
                while ((n = input.read(buffer)) != -1) {
                    if (Thread.currentThread().isInterrupted()) throw new InterruptedIOException();
                    received += n;
                    if (received > size) throw new IOException("Asset exceeds expected size");
                    output.write(buffer, 0, n); progress.update(received);
                }
                output.getFD().sync();
            }
            if (received < size) throw new EOFException("Incomplete resource");
            if (!valid(part, size, sha)) {
                part.delete();
                throw new IOException("Resource integrity check failed");
            }
            // Atomic replacement keeps an interrupted download from becoming usable.
            if (!part.renameTo(file)) throw new IOException("Cannot install verified resource");
        } finally {
            connection.disconnect();
        }
    }
}
