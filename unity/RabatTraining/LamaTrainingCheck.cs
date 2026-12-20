using RabatRunner;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

public static class LamaTrainingCheck
{
    public static void Run()
    {
        EditorSceneManager.OpenScene("Assets/RabatRunner/Scenes/SaleTramLine.unity");
        var run=Object.FindAnyObjectByType<RabatRun>();
        if(!run || !run.courier || !run.animatedCourier || !run.screen) throw new System.Exception("Missing scene binding");
        var kit=Resources.Load<GameObject>("Kasbah");
        var clips=Resources.LoadAll<AnimationClip>("Kasbah");
        Debug.Log("Kasbah clips "+string.Join(",",System.Array.ConvertAll(clips,c=>c.name)));
        if(!kit || !kit.GetComponentInChildren<SkinnedMeshRenderer>() || clips.Length<4)throw new System.Exception("Kasbah import failed");
        var root=Object.Instantiate(run.courier);
        try {
            var agent=new CourierMotion(root,run.animatedCourier);
            agent.Shift(1);
            for(int i=0;i<45;i++) agent.Step(1f/60,9);
            if(agent.X!=3 || !agent.Jump()) throw new System.Exception("Partner motion");
            agent.Reset();
            if(agent.X!=0 || agent.Height!=0) throw new System.Exception("Partner reset");
        } finally { Object.DestroyImmediate(root.gameObject); }
        PlayerSettings.Android.optimizedFramePacing=true;
        AssetDatabase.SaveAssets();
        Debug.Log("LAMA PASS SaleTramLine bindings, courier motion and reset. Android frame pacing "+PlayerSettings.Android.optimizedFramePacing);
    }
}
