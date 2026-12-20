using UnityEngine;
using UnityEditor;
using UnityEditor.SceneManagement;
using RabatRunner;
using System.Reflection;

// Isolated batch Play Mode smoke. SessionState survives the editor domain reload.
[InitializeOnLoad]
public static class KasbahSmoke
{
    const string Key="lama.kasbah.smoke";
    static bool started;
    static double deadline;
    static KasbahSmoke(){
        if(SessionState.GetBool(Key,false))Attach();
    }
    static void Attach(){
        deadline=EditorApplication.timeSinceStartup+120;
        EditorApplication.update-=Tick;
        EditorApplication.update+=Tick;
    }
    public static void Start(){
        EditorSceneManager.OpenScene("Assets/RabatRunner/Scenes/SaleTramLine.unity");
        SessionState.SetBool(Key,true);
        Attach();
        EditorApplication.EnterPlaymode();
    }
    static void Done(int code){
        EditorApplication.update-=Tick;
        SessionState.EraseBool(Key);
        EditorApplication.Exit(code);
    }
    static void Tick(){
        try{
            if(EditorApplication.timeSinceStartup>deadline){ Debug.LogError("Kasbah play timeout");Done(2);return;}
            if(!EditorApplication.isPlaying)return;
            var game=Object.FindAnyObjectByType<RabatRun>();
            if(!game || game.Player==null)return;
            if(!started){
                started=true;
                game.SendMessage("CycleDrill");game.SendMessage("CycleDrill");
                game.SendMessage("Confirm");
                game.SendMessage("Guard");game.SendMessage("Dash");
                game.Player.Shift(1);
                return;
            }
            if(game.Distance<7)return;
            var instance=typeof(RabatRun).GetField("athlete",BindingFlags.Instance|BindingFlags.NonPublic).GetValue(game) as GameObject;
            if(!instance||!instance.activeInHierarchy || game.Player.X!=3 || !instance.GetComponentInChildren<SkinnedMeshRenderer>())throw new System.Exception("Missing animated player");
            game.SendMessage("Pause");
            if(game.State!=RunState.Paused)throw new System.Exception("Pause failed");
            game.SendMessage("Confirm");
            if(game.State!=RunState.Running)throw new System.Exception("Resume failed");
            Debug.Log("LAMA PLAY PASS Kasbah active mesh, distance "+game.Distance+", lane "+game.Player.Lane+", pause and resume");
            Done(0);
        }catch(System.Exception e){Debug.LogException(e);Done(3);}
    }
}
