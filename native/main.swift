import AppKit
import WebKit

final class PetView: WKWebView {
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
}
final class Overlay: NSPanel {
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
}

final class Companion: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate, NSMenuDelegate {
    var panel: Overlay!
    var web: PetView!
    let status = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
    var regions = [CGRect]()
    var busy = false, pass = false, quiet = false, paused = false, sound = true
    var loaded = false, follow = false
    var canPaint = false, painted = true
    var lastWindows = ""
    var mouse = CGPoint.zero
    var selected = -1
    var scale = 1.0
    let checking = CommandLine.arguments.contains("--check")
    func applicationDidFinishLaunching(_ note: Notification) {
        let frame = NSScreen.screens[0].visibleFrame
        panel = Overlay(contentRect: frame, styleMask: [.borderless,.nonactivatingPanel], backing: .buffered, defer: false)
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false
        panel.isFloatingPanel = true
        panel.level = .floating
        panel.hidesOnDeactivate = false
        panel.collectionBehavior = [.canJoinAllSpaces,.fullScreenAuxiliary,.ignoresCycle,.stationary]
        panel.ignoresMouseEvents = true
        let config = WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(self, name:"host")
        web = PetView(frame:CGRect(origin:.zero,size:frame.size),configuration:config)
        web.navigationDelegate = self
        web.setValue(false,forKey:"drawsBackground")
        web.underPageBackgroundColor = .clear
        web.autoresizingMask = [.width,.height]
        panel.contentView = web
        status.button?.image = NSImage(systemSymbolName:"bird.fill",accessibilityDescription:"啾啾小院") ?? NSImage(systemSymbolName:"leaf.fill",accessibilityDescription:"啾啾小院")
        status.button?.toolTip = "啾啾小院"
        let menu = NSMenu()
        menu.delegate = self
        status.menu = menu
        loadPage()
        Timer.scheduledTimer(timeInterval:1.0/60,target:self,selector:#selector(pointer),userInfo:nil,repeats:true)
        Timer.scheduledTimer(timeInterval:0.65,target:self,selector:#selector(ledges),userInfo:nil,repeats:true)
        if checking {
            DispatchQueue.main.asyncAfter(deadline:.now()+12) { print("check timed out");exit(1) }
        }
    }
    func loadPage() {
        let root = Bundle.main.resourceURL!.appendingPathComponent("pet")
        web.loadFileURL(root.appendingPathComponent("index.html"),allowingReadAccessTo:root)
    }
    func applicationDidChangeScreenParameters(_ notification: Notification) {
        if let frame = NSScreen.screens.first?.visibleFrame {panel?.setFrame(frame,display:true)}
    }
    func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool)->Bool {
        panel.orderFrontRegardless();return true
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        loaded=false;busy=false;panel.ignoresMouseEvents=true;lastWindows="";loadPage()
    }
    func js(_ script:String) {
        web.evaluateJavaScript(script) { _,error in
            if let error { NSLog("Pet: %@",error.localizedDescription) }
        }
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let msg = message.body as? [String:Any],
              let event = msg["type"] as? String else {return}
        switch event {
        case "ready":
            loaded = true
            canPaint = msg["data"] as? Bool ?? false
            if canPaint && !painted { js("pet.setPainted(false)") }
            panel.orderFrontRegardless()
            js("pet.configure(\(quiet),\(follow),\(sound),\(scale))")
            if checking { runCheck() }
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
        case "error": NSLog("Pet: %@",String(describing:msg["data"]))
        default: break
        }
    }
    func accepts(_ p:CGPoint)->Bool {
        !pass && (busy || regions.contains { $0.contains(p) })
    }
    @objc func pointer() {
        guard loaded,panel.isVisible else {return}
        let global = NSEvent.mouseLocation
        let p = CGPoint(x:global.x-panel.frame.minX,y:panel.frame.maxY-global.y)
        let ignore = !accepts(p)
        if panel.ignoresMouseEvents != ignore {panel.ignoresMouseEvents = ignore}
        if !paused && !quiet && !busy && p != mouse && web.bounds.contains(p) {
            mouse = p
            js("pet.mouse(\(Int(p.x)),\(Int(p.y)))")
        }
    }
    // Use only the position, size and window number. No screen image or titles.
    @objc func ledges() {
        guard loaded,panel.isVisible,!paused,!checking,
              let screen = NSScreen.screens.first,
              let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements],kCGNullWindowID) as? [[String:Any]] else {return}
        let offset = screen.frame.maxY-panel.frame.maxY
        var rects = [CGRect](), result = [[String:Int]]()
        for item in list {
            guard item[kCGWindowLayer as String] as? Int == 0,
                  let id = item[kCGWindowNumber as String] as? Int,
                  let bounds = item[kCGWindowBounds as String] as? [String:Any],
                  let r = CGRect(dictionaryRepresentation:bounds as CFDictionary),
                  r.width>130,r.height>60 else {continue}
            defer {rects.append(r)}
            let segment = CGRect(x:r.minX+6,y:r.minY-1,width:r.width-12,height:3)
            if !rects.contains(where:{$0.intersects(segment)}) && r.minY>offset && r.minY<offset+panel.frame.height && r.minX>=0 && r.maxX<=panel.frame.width+2 {
                result.append(["id":id,"x":Int(r.minX),"y":Int(r.minY-offset),"w":Int(r.width)])
            }
        }
        if let data = try? JSONSerialization.data(withJSONObject:result,options:.sortedKeys),
           let string = String(data:data,encoding:.utf8),string != lastWindows {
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
        add("选择小鸟…","pick")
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
        switch action {
        case "quit": NSApp.terminate(nil);return
        case "pass": pass.toggle();return
        case "painted":
            painted.toggle()
            js("pet.setPainted(\(painted))")
            return
        case "hide":
            if panel.isVisible {panel.orderOut(nil)} else {panel.orderFrontRegardless()}
            return
        case "quiet": quiet.toggle();follow=false
        case "sound": sound.toggle()
        case "follow": follow.toggle();quiet=false;mouse = .zero
        case "large": scale=1.24
        case "normal": scale=1
        case "small": scale=0.78
        default: js("pet.act('\(action)',\(selected))");return
        }
        js("pet.configure(\(quiet),\(follow),\(sound),\(scale))")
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
