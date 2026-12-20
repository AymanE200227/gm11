using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UIElements;

namespace RabatRunner
{
    public sealed partial class StreetCourse
    {
        // Consult the actual pooled rows. The partner never consumes a pickup or hit.
        public int Avoid(double at, int lane, float lookAhead)
        {
            foreach(var row in rows)
                if(row.at >= at - .8 && row.at <= at + lookAhead && row.lane == lane)
                    return row.safe != lane ? row.safe : 1;
            return lane;
        }
    }

    public sealed partial class RabatRun
    {
        enum Drill { Solo, Chase, Escape }
        Drill drill;
        Transform partnerRoot;
        CourierMotion partner;
        Button mode, fire;
        Label health;
        float clock, decision, nextShot, impact, aim, nextDodge;
        int hp;
        bool queued;
        const float Lead = 4.6f;

        void PreparePartner()
        {
            // Capture the original LOD and star before the first rig takes ownership.
            partnerRoot=Instantiate(courier,courier.parent);
            partnerRoot.gameObject.SetActive(false);
        }
        void AddTrainingControls()
        {
            mode=new Button(CycleDrill){text="Solo  /  Tap for bot training",focusable=false};
            mode.style.marginTop=8;
            primary.parent.parent.Add(mode);
            health=new Label { pickingMode=PickingMode.Ignore };
            health.style.color=new Color(1,.8f,.36f);
            score.parent.Add(health);
            fire=new Button(QueueShot){text="Tag   F",focusable=false};
            fire.style.position=Position.Absolute;
            fire.style.right=22; fire.style.bottom=48; fire.style.minHeight=56;
            fire.style.backgroundColor=new Color(1,.78f,.31f);
            fire.style.color=new Color(.07f,.18f,.16f);
            hud.parent.Add(fire); Powers();
        }
        void CycleDrill()
        {
            drill=(Drill)(((int)drill+1)%3);
            mode.text=drill==Drill.Solo ? "Solo  /  Tap for bot training" :
                drill==Drill.Chase ? "Training  /  Catch the bot" : "Training  /  Escape the bot";
            subtitle.text=drill==Drill.Solo ? "Follow the coins along the tramway." :
                drill==Drill.Chase ? "Match its lane. Tap Tag or press F." : "Jump or change lane when warned.";
        }
        void ResetTraining()
        {
            if(drill==Drill.Escape)LoadKit();
            KitVisible(drill==Drill.Escape);
            guardReady=dashReady=dashUntil=0;lastPose=-1;
            partnerRoot.gameObject.SetActive(drill!=Drill.Solo);
            if(drill==Drill.Solo) return;
            partner ??= new CourierMotion(partnerRoot,animatedCourier);
            partner.Reset();
            clock=decision=impact=0; nextShot=2.5f; nextDodge=1.7f;
            hp=100; queued=false;
            UpdateDrillHud();
        }
        void ShowTraining(RunState state)
        {
            ward.style.display=surge.style.display=state==RunState.Running && drill==Drill.Escape ? DisplayStyle.Flex : DisplayStyle.None;
            mode.style.display=state==RunState.Ready || state==RunState.Finished ? DisplayStyle.Flex : DisplayStyle.None;
            health.style.display=drill==Drill.Solo ? DisplayStyle.None : DisplayStyle.Flex;
            fire.style.display=state==RunState.Running && drill==Drill.Chase ? DisplayStyle.Flex : DisplayStyle.None;
            if(state!=RunState.Running) queued=false;
        }
        void QueueShot() { if(State==RunState.Running && clock>=nextShot) queued=true; }
        void UpdateDrillHud()
        {
            health.text=(drill==Drill.Chase ? "Bot " : "You ")+hp+" HP   "+Mathf.CeilToInt(90-clock)+"s"+
                (impact>0 ? (drill==Drill.Escape ? "   Dodge!" : "   Tagging") : "");
            fire.SetEnabled(clock>=nextShot);
        }
        bool StepTraining(float dt,float speed)
        {
            if(drill==Drill.Solo) return false;
            bool chase=drill==Drill.Chase;
            float offset=chase ? Lead : -1.9f;
            float previous=clock;
            clock+=dt;
            if(!chase){
                if(Keyboard.current?.qKey.wasPressedThisFrame==true)Guard();
                if(Keyboard.current?.eKey.wasPressedThisFrame==true)Dash();
                ward.SetEnabled(clock>=guardReady);surge.SetEnabled(clock>=dashReady);
                if(clock<dashUntil)Distance+=speed*dt*.35f;
                KitStep(dt);
            }
            if(clock>=decision)
            {
                decision=clock+.2f;
                int safe=course.Avoid(Distance+offset,partner.Lane,speed*.85f);
                if(safe==partner.Lane){
                    if(!chase) safe=Player.Lane;
                    else if(clock>=nextDodge){
                        nextDodge=clock+2.8f;
                        safe=partner.Lane==0 ? (Mathf.FloorToInt(clock)%2==0 ? 1 : -1) : 0;
                    }
                    if(course.Avoid(Distance+offset,safe,speed*.8f)!=safe) safe=partner.Lane;
                }
                partner.Shift(System.Math.Sign(safe-partner.Lane));
            }
            partner.Step(dt,speed);
            partnerRoot.position+=Vector3.forward*offset;
            // Keep a pursuer directly behind the player out of the camera sightline.
            bool visible=chase || Mathf.Abs(partner.X-Player.X)>1.25f;
            if(partnerRoot.gameObject.activeSelf!=visible) partnerRoot.gameObject.SetActive(visible);
            if(chase && Keyboard.current?.fKey.wasPressedThisFrame==true) QueueShot();
            var source=chase ? Player : partner;
            var target=chase ? partner : Player;
            if(clock>=nextShot && (chase ? queued : Mathf.Abs(target.X-source.X)<.9f)){
                queued=false; aim=source.X; nextShot=clock+2.2f; impact=clock+(chase?.38f:.62f);
                Play(jumpTone); UpdateDrillHud();
            }
            if(impact>0 && clock>=impact){
                impact=0;
                if((chase||protection<=0&&clock>=dashUntil)&&Mathf.Abs(target.X-aim)<.95f && target.Height<.65f && !target.Sliding &&
                    course.Avoid(Distance+Mathf.Min(0,offset),Mathf.RoundToInt(aim/3),Mathf.Abs(offset))==Mathf.RoundToInt(aim/3)){
                    hp=Mathf.Max(0,hp-22); Play(chase?bonusTone:impactTone);
                }
                UpdateDrillHud();
            }
            if((int)previous!=(int)clock || previous<nextShot && clock>=nextShot) UpdateDrillHud();
            if(hp>0 && clock<90) return false;
            FinishDrill(chase ? hp==0 : hp>0);
            return true;
        }
        bool DrillCollision()
        {
            if(drill==Drill.Solo) return false;
            if(drill==Drill.Escape) hp=Mathf.Max(0,hp-18);
            else nextShot=Mathf.Max(nextShot,clock+1);
            protection=1.2f; UpdateDrillHud();
            if(hp==0) FinishDrill(false);
            return true;
        }
        void FinishDrill(bool won)
        {
            Present(RunState.Finished);
            title.text=won ? "Training won" : "Bot wins";
        }
        void ReleaseTraining()
        {
            ReleaseKit();
            mode?.RemoveFromHierarchy(); fire?.RemoveFromHierarchy(); health?.RemoveFromHierarchy();
            if(partnerRoot) Destroy(partnerRoot.gameObject);
        }
    }
}
