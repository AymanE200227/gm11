using UnityEngine;
using UnityEngine.UIElements;
using UnityEngine.Animations;
using UnityEngine.Playables;
using UnityEngine.InputSystem;
using System.Linq;

namespace RabatRunner
{
    public sealed partial class RabatRun
    {
        // Only the practice presentation uses the imported mesh. CourierMotion
        // owns lane, collision, height and slide timing throughout the run.
        GameObject athlete;
        Renderer[] original;
        PlayableGraph graph;
        AnimationMixerPlayable blend;
        AnimationClipPlayable[] motions;
        Button ward, surge;
        float guardReady, dashReady, dashUntil;
        int lastPose=-1;
        void LoadKit()
        {
            if(athlete) return;
            var prefab=Resources.Load<GameObject>("Kasbah");
            var clips=Resources.LoadAll<AnimationClip>("Kasbah");
            string[] ids={"118","047","048"};
            var required=ids.Select(id=>clips.FirstOrDefault(c=>c.name.EndsWith(id))).ToArray();
            if(!prefab || required.Any(c=>!c)) return;
            original=courier.GetComponentsInChildren<Renderer>(true).Where(r=>r.enabled).ToArray();
            athlete=Instantiate(prefab);
            var animator=athlete.GetComponentInChildren<Animator>() ?? athlete.AddComponent<Animator>();
            animator.applyRootMotion=false;
            graph=PlayableGraph.Create("Kasbah");
            graph.SetTimeUpdateMode(DirectorUpdateMode.Manual);
            blend=AnimationMixerPlayable.Create(graph,3);
            AnimationPlayableOutput.Create(graph,"Track",animator).SetSourcePlayable(blend);
            motions=new AnimationClipPlayable[3];
            for(int i=0;i<3;i++){
                motions[i]=AnimationClipPlayable.Create(graph,required[i]);
                graph.Connect(motions[i],0,blend,i);
            }
            motions[2].SetSpeed(1.53/.7);
            graph.Play();
        }
        void KitVisible(bool visible)
        {
            if(!athlete)return;
            athlete.SetActive(visible);
            foreach(var r in original)r.enabled=!visible;
        }
        void KitStep(float dt)
        {
            if(!athlete || drill!=Drill.Escape)return;
            int pose=Player.Sliding?2:Player.Height>.04f?1:0;
            if(pose!=lastPose){motions[pose].SetTime(0);lastPose=pose;}
            float alpha=1-Mathf.Exp(-24*dt);
            for(int i=0;i<3;i++)blend.SetInputWeight(i,Mathf.Lerp(blend.GetInputWeight(i),i==pose?1:0,alpha));
            if(motions[0].GetTime()>=motions[0].GetAnimationClip().length)
                motions[0].SetTime(motions[0].GetTime()%motions[0].GetAnimationClip().length);
            athlete.transform.position=courier.position+Vector3.up*.94f;
            graph.Evaluate(dt);
        }
        void Powers()
        {
            ward=new Button(Guard){text="Shield  Q",focusable=false};
            surge=new Button(Dash){text="Boost  E",focusable=false};
            foreach(var b in new[]{ward,surge}){
                b.style.position=Position.Absolute;b.style.right=16;b.style.bottom=b==ward?121:54;
                b.style.minHeight=54;b.style.backgroundColor=b==ward?new Color(.1f,.85f,.95f):new Color(1,.76f,.25f);
                b.style.color=new Color(.04f,.17f,.19f);hud.parent.Add(b);
            }
        }
        void Guard(){
            if(State!=RunState.Running||drill!=Drill.Escape||clock<guardReady)return;
            guardReady=clock+9.7f;protection=2.1f;Play(bonusTone);
        }
        void Dash(){
            if(State!=RunState.Running||drill!=Drill.Escape||clock<dashReady)return;
            dashReady=clock+7.6f;dashUntil=clock+1.55f;Play(jumpTone);
        }
        void ReleaseKit(){
            if(graph.IsValid())graph.Destroy();
            if(athlete)Destroy(athlete);
            ward?.RemoveFromHierarchy();surge?.RemoveFromHierarchy();
        }
    }
}
