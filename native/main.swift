import AppKit
import WebKit

final class Companion: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate, NSMenuDelegate {
    var surfaces=[Surface]()
    var desktops=[Desktop]()
    var descriptions=[String]()
    var web:PetView { surfaces[0].web }
    var panel:Overlay { surfaces[0].panel }
    var loaded:Bool { surfaces.first?.ready == true }
    var hidden=false
    var lastScene:String?
    var layoutRevision=0
    let testSplit = CommandLine.arguments.contains("--check-displays")
    let checking = CommandLine.arguments.contains("--check") || CommandLine.arguments.contains("--check-displays")
    let sceneKey="JustBirds.scene.1"
    let status = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
    var regions = [CGRect]()
    var busy = false, pass = false, quiet = false, paused = false, sound = true
    var follow = false
    var canPaint = false, painted = true
    var lastWindows = ""
    var mouse = CGPoint.zero
    var selected = -1
    var scale = 1.0
    func applicationDidFinishLaunching(_ note: Notification) {
        if !checking {
            lastScene=UserDefaults.standard.string(forKey:sceneKey)
            if let settings=UserDefaults.standard.dictionary(forKey:"JustBirds.preferences.1") {
                quiet=settings["quiet"] as? Bool ?? false
                painted=settings["painted"] as? Bool ?? true
                sound=settings["sound"] as? Bool ?? true
                if let k=settings["scale"] as? Double,[0.78,1.0,1.24].contains(k) {scale=k}
            }
        }
        arrange()
        status.button?.image = NSImage(systemSymbolName:"bird.fill",accessibilityDescription:"啾啾小院") ?? NSImage(systemSymbolName:"leaf.fill",accessibilityDescription:"啾啾小院")
        status.button?.toolTip = "啾啾小院"
        let menu = NSMenu()
        menu.delegate = self
        status.menu = menu
        Timer.scheduledTimer(timeInterval:1.0/60,target:self,selector:#selector(pointer),userInfo:nil,repeats:true)
        Timer.scheduledTimer(timeInterval:0.65,target:self,selector:#selector(ledges),userInfo:nil,repeats:true)
        if checking {
            DispatchQueue.main.asyncAfter(deadline:.now()+22) { print("check timed out");exit(1) }
        }
    }
    func arrange(){
        let next=Desktop.current(split:testSplit)
        guard let first=next.first else {return}
        let changed=desktops != next
        desktops=next
        descriptions=next.map { json($0.describe(primary:first.frame)) }
        while surfaces.count>next.count {surfaces.removeLast().close()}
        for (i,d) in next.enumerated(){
            if i>=surfaces.count {surfaces.append(Surface(d.frame,host:self,viewer:i>0))}
            let surface=surfaces[i]
            surface.panel.setFrame(d.frame,display:true)
            if surface.ready && !hidden {surface.panel.orderFrontRegardless()}
        }
        if changed {
            layoutRevision+=1
            busy=false;regions=[];mouse = .zero;lastWindows=""
            if loaded {applyLayout()}
        }
    }
    func applyLayout(){
        let list="["+descriptions.joined(separator:",")+"]"
        // Parse the stored value as data, never as executable JavaScript.
        var saved="null"
        if let raw=lastScene,raw.utf8.count<16384,
           let state=try? JSONSerialization.jsonObject(with:Data(raw.utf8)) as? [String:Any] {
            saved=json(state)
        }
        js("pet.setDisplays(\(list),\(saved),\(layoutRevision))")
    }
    func applicationDidChangeScreenParameters(_ notification: Notification) {
        arrange()
    }
    func setHidden(_ value:Bool){
        hidden=value
        for s in surfaces where s.ready {
            if hidden {s.panel.orderOut(nil)} else {s.panel.orderFrontRegardless()}
        }
        if !hidden && loaded {js("pet.redraw()")}
    }
    func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool)->Bool {
        setHidden(false);return true
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        guard let s=surfaces.first(where:{$0.web===webView}) else {return}
        if s===surfaces.first {busy=false;lastWindows="";regions=[]}
        s.loadPage()
    }
    func js(_ script:String) {
        guard loaded else {return}
        web.evaluateJavaScript(script) { _,error in
            if let error { NSLog("Pet: %@",error.localizedDescription) }
        }
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame,let msg=message.body as? [String:Any],let event=msg["type"] as? String,
              let index=surfaces.firstIndex(where:{$0.web===message.webView}) else {return}
        let surface=surfaces[index]
        if event=="ready" {
            surface.ready=true
            if !hidden {surface.panel.orderFrontRegardless()}
            if index==0 {
                canPaint=msg["data"] as? Bool ?? false
                if canPaint && !painted {js("pet.setPainted(false)")}
                applyLayout()
                js("pet.configure(\(quiet || testSplit),\(follow),\(sound && !checking),\(scale))")
                if paused {js("pet.act('toggle')")}
            }else {js("pet.redraw()")}
            if checking && surfaces.allSatisfy({$0.ready}) {
                if testSplit {runDisplayCheck()} else {runCheck()}
            }
            return
        }
        if event=="error" {NSLog("Pet: %@",String(describing:msg["data"]));return}
        if index>0 {
            if event=="input",let input=msg["data"] as? [String:Any] {
                js("pet.input("+json(input)+")")
            }
            return
        }
        switch event {
        case "save":
            if let state=msg["data"] as? String,state.utf8.count<16384 {
                lastScene=state
                if !checking {UserDefaults.standard.set(state,forKey:sceneKey)}
            }
        case "paint":
            guard let info=msg["data"] as? [String:Any],let ids=info["ids"] as? [String],
                  info["revision"] as? Int == layoutRevision,let frame=info["frame"] as? String else {return}
            for i in surfaces.indices.dropFirst(){
                let s=surfaces[i]
                let active=ids.contains(desktops[i].id)
                if active || s.active {
                    let data=active ? frame : "null"
                    s.paint("pet.showFrame("+descriptions[i]+","+data+")")
                }
                s.active=active
            }
        case "regions":
            guard let info = msg["data"] as? [String:Any],let rects = info["group"] as? [[Double]] else {return}
            busy = info["busy"] as? Bool ?? false
            regions = rects.compactMap { r in
                guard r.count == 4 else {return nil}
                return CGRect(x:r[0],y:r[1],width:r[2],height:r[3])
            }
        case "paused": paused = msg["data"] as? Bool ?? false
        case "menu":
            selected = msg["data"] as? Int ?? -1
            let menu = NSMenu()
            fill(menu)
            menu.popUp(positioning:nil,at:NSEvent.mouseLocation,in:nil)
        default: break
        }
    }
    func accepts(_ p:CGPoint)->Bool {
        !pass && (busy || regions.contains { $0.contains(p) })
    }
    @objc func pointer() {
        guard loaded,!hidden else {return}
        let global=NSEvent.mouseLocation
        let p=CGPoint(x:global.x-desktops[0].frame.minX,y:desktops[0].frame.maxY-global.y)
        for (i,s) in surfaces.enumerated(){
            let ignore = !s.ready || !accepts(p) || (!busy && !desktops[i].frame.contains(global))
            if s.panel.ignoresMouseEvents != ignore {s.panel.ignoresMouseEvents=ignore}
        }
        if busy {
            js("pet.track(\(p.x),\(p.y),\(NSEvent.pressedMouseButtons & 1 != 0))")
        }else if !paused && !quiet && p != mouse {
            mouse=p
            js("pet.mouse(\(p.x),\(p.y))")
        }
    }
    // Clip a spanning window's top edge separately to each usable screen.
    @objc func ledges(){
        guard loaded,!hidden,!paused,!checking,
              let list=CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements],kCGNullWindowID) as? [[String:Any]] else {return}
        var rects=[CGRect](),result=[[String:Any]]()
        let origin=desktops[0].frame
        for item in list {
            guard item[kCGWindowLayer as String] as? Int == 0,
                  let id=item[kCGWindowNumber as String] as? Int,
                  let bounds=item[kCGWindowBounds as String] as? [String:Any],
                  let r=CGRect(dictionaryRepresentation:bounds as CFDictionary),
                  r.width>130,r.height>60 else {continue}
            defer {rects.append(r)}
            for screen in desktops {
                let a=screen.safe,top=origin.maxY-a.maxY
                let x=max(r.minX,a.minX-origin.minX),w=min(r.maxX,a.maxX-origin.minX)-x
                if w<=130 || r.minY<=top || r.minY>=top+a.height {continue}
                let segment=CGRect(x:x+6,y:r.minY-1,width:w-12,height:3)
                if !rects.contains(where:{$0.intersects(segment)}) {
                    result.append(["id":"\(screen.id):\(id)","window":id,"x":Int(x),"y":Int(r.minY),"w":Int(w)])
                }
            }
        }
        if let data=try? JSONSerialization.data(withJSONObject:result,options:.sortedKeys),
           let string=String(data:data,encoding:.utf8),string != lastWindows {
            lastWindows=string;js("pet.setWindows(\(string))")
        }
    }
    func menuNeedsUpdate(_ menu:NSMenu) { selected = -1;fill(menu) }
    func fill(_ menu:NSMenu) {
        menu.removeAllItems()
        func add(_ title:String,_ cmd:String,_ on:Bool=false){
            let item=menu.addItem(withTitle:title,action:#selector(command(_:)),keyEquivalent:"")
            item.target=self;item.representedObject=cmd
            item.state = on ? .on : .off
        }
        if selected>=0 && selected<3 {
            let name=["小绿","小蓝","小灰"][selected]
            add("喂\(name)吃鸟粮","oneFood");add("给\(name)喝水","oneWater")
            add("单独回笼 / 放出","oneHome")
            let motions=NSMenu()
            let choices=[("转一圈","turn"),("歪头看","look"),("点头","nod"),("探身","peek"),("啾啾叫","sing"),
                         ("连跳","hop"),("踏步","step"),("扑翅","flap"),("啄地","peck"),
                         ("甩尾","tail"),("抖羽","ruffle"),("梳理羽毛","preen"),
                         ("伸懒腰","stretch"),("挠痒","scratch"),("单脚打盹","nap")]
            for (title,commandID) in choices {
                if commandID == "turn" && !(canPaint && painted) { continue }
                let item=motions.addItem(withTitle:title,action:#selector(command(_:)),keyEquivalent:"")
                item.target=self;item.representedObject="do-"+commandID
            }
            menu.addItem(withTitle:"让\(name)做动作",action:nil,keyEquivalent:"").submenu=motions
            menu.addItem(.separator())
        }
        add(desktops.count>1 ? "选择小鸟…（主屏）" : "选择小鸟…","pick")
        if desktops.count>1 {
            let routes=NSMenu()
            for (i,s) in desktops.enumerated(){
                let label=i==0 ? "主屏" : "屏幕 \(i+1)"
                let item=routes.addItem(withTitle:"\(label) · \(s.name)",action:#selector(command(_:)),keyEquivalent:"")
                item.target=self;item.representedObject="screen-"+s.id
            }
            menu.addItem(withTitle:selected<0 ? "让放飞的小鸟飞往" : "飞往显示器",action:nil,keyEquivalent:"").submenu=routes
        }
        add("全部回笼 / 放飞","door");add("添鸟粮","food");add("加清水","water")
        add("逗一逗","call");menu.addItem(.separator())
        add("追着鼠标飞","follow",follow);add("安静陪伴","quiet",quiet);add("鸟叫声","sound",sound)
        if canPaint { add("三渲二 · 360° 转向","painted",painted) }
        add("小号","small",scale==0.78);add("中号","normal",scale==1);add("大号","large",scale==1.24)
        menu.addItem(.separator())
        add("鼠标完全穿透","pass",pass)
        add(paused ? "继续活动" : "暂停活动","toggle")
        add(panel.isVisible ? "隐藏桌宠" : "显示桌宠","hide")
        add("退出啾啾小院","quit")
    }
    @objc func command(_ sender:NSMenuItem) {
        guard let action = sender.representedObject as? String else {return}
        if action.hasPrefix("screen-"){
            let birds=selected<0 ? [0,1,2] : [selected]
            js("pet.sendBirds("+json(birds)+","+json(String(action.dropFirst(7)))+")")
            return
        }
        switch action {
        case "quit": NSApp.terminate(nil);return
        case "pass": pass.toggle();return
        case "painted":
            painted.toggle()
            savePreferences()
            js("pet.setPainted(\(painted))")
            return
        case "hide":
            setHidden(!hidden)
            return
        case "quiet": quiet.toggle();follow=false
        case "sound": sound.toggle()
        case "follow": follow.toggle();quiet=false;mouse = .zero
        case "large": scale=1.24
        case "normal": scale=1
        case "small": scale=0.78
        default: js("pet.act('\(action)',\(selected))");return
        }
        savePreferences()
        js("pet.configure(\(quiet),\(follow),\(sound),\(scale))")
    }
    func savePreferences(){
        if !checking {
            UserDefaults.standard.set(["quiet":quiet,"sound":sound,"scale":scale,"painted":painted] as [String:Any],forKey:"JustBirds.preferences.1")
        }
    }
    func runDisplayCheck(){
        guard desktops.count==2 else {exit(1)}
        js("pet.sendBirds([1], 'test-1')")
        func verify(){
            let script="""
            (()=>{const b=flock[1],x=Math.floor(b.x-viewport.x),y=Math.floor(b.y-viewport.y);
            if(!viewer||!replicaFrame||b.trip||x<0||x>innerWidth)return false
            const rect=c.getImageData((x-20)*D,(y-46)*D,40*D,40*D)
            return useModel&&rect.data.some((v,i)=>i%4===3&&v>120)&&flock.length===3
            })()
            """
            surfaces[1].web.evaluateJavaScript(script){ [self] result,error in
                if let error {print(error);exit(1)}
                if result as? Bool != true {
                    DispatchQueue.main.asyncAfter(deadline:.now()+0.2){verify()};return
                }
                let test="""
                (()=>{const b=flock[1]
                const ok=displays.length===2&&birdScreen(b)===displays[1]&&birdScreen(flock[0])===primary()
                pet.moveBirds([1],true)
                return ok&&b.locked&&!!b.trip.path})()
                """
                web.evaluateJavaScript(test){ value,error in
                    print("two panels: secondary rendered, primary recall=\(String(describing:value))")
                    exit(value as? Bool == true && error==nil ? 0 : 1)
                }
            }
        }
        DispatchQueue.main.asyncAfter(deadline:.now()+0.8){verify()}
    }
    func runCheck(){
        DispatchQueue.main.asyncAfter(deadline:.now()+1.5) { [self] in
            let test = """
            (()=>{const alpha=getComputedStyle(document.body).backgroundColor;
              const count=flock.length;
              pet.act('pick')
              const picker=!document.querySelector('#picker').hidden && document.querySelectorAll('#picker section button').length===3;
              pet.act('pick')
              pet.moveBirds([2,0],true)
              const mixed=flock[0].locked && flock[2].locked && !flock[1].inside
              pet.act('door');pet.act('oneFood',1);pet.mouse(200,320);
              return ready && desktop && useModel && !document.getElementById('rotateTools').hidden && picker && mixed && count===3 && alpha==='rgba(0, 0, 0, 0)' && flock.every(b=>b.inside) && meals.length===1
            })()
            """
            let hit = regions.first.map{accepts(CGPoint(x:$0.midX,y:$0.midY))} ?? false
            let blank = !accepts(CGPoint(x:15,y:17))
            let clear = !panel.isOpaque && panel.backgroundColor.alphaComponent==0
            web.evaluateJavaScript(test){value,error in
                print("panel transparent=\(clear) hit=\(hit) blank=\(blank) scene=\(String(describing:value)) error=\(String(describing:error))")
                exit(clear && hit && blank && value as? Bool == true ? 0 : 1)
            }
        }
    }
}
let app=NSApplication.shared
app.setActivationPolicy(.accessory)
let companion=Companion()
app.delegate=companion
app.run()
