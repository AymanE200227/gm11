package com.game11.hub;
import java.io.*;
import java.nio.file.*;
public class ResourceCacheCheck {
    public static void main(String[] args) throws Exception {
        File root=Files.createTempDirectory("game11-resources-check").toFile(),old=new File(root,"old"),current=new File(root,"current");
        old.mkdirs();current.mkdirs();
        String path="games/subway-runner/assets/running.fbx";
        File source=ResourceFiles.resolve(old,path);source.getParentFile().mkdirs();Files.write(source.toPath(),new byte[]{0,1,2,3,4});
        String hash=ResourceFiles.hash(source);
        if(!ResourceFiles.reuse(current,path,5,hash)||!ResourceFiles.valid(ResourceFiles.resolve(current,path),5,hash))throw new AssertionError("Verified cache was not reused");
        try(InputStream stream=ResourceFiles.openParts(current,new String[]{path,path})){
            if(!java.util.Arrays.equals(stream.readAllBytes(),new byte[]{0,1,2,3,4,0,1,2,3,4}))
                throw new AssertionError("Part order or byte integrity failed");
        }
        try {
            ResourceFiles.openParts(current,new String[]{path,"games/missing"});
            throw new AssertionError("Missing part accepted");
        } catch (IOException expected) {}
        File other=new File(root,"other");other.mkdirs();
        if(ResourceFiles.reuse(other,path,5,"0".repeat(64)))throw new AssertionError("Corrupt cache was accepted");
        for(String invalid:new String[]{"../account","games/../account","private/key"}){
            try{ResourceFiles.resolve(root,invalid);throw new AssertionError("Invalid path accepted");}catch(IOException expected){}
        }
        System.out.println("PASS verified media/game cache reuse, corrupt cache rejection and path boundaries");
    }
}
