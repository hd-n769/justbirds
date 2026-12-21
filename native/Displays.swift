import AppKit
import WebKit

// Use the primary screen's top left as the Quartz/JS origin. Keep logical
// points across screens, so each WebView can supply its own backing scale.
struct Desktop: Equatable {
    let id: String
    let name: String
    let frame: CGRect
    let safe: CGRect

    static func current(split: Bool) -> [Desktop] {
        guard let main = NSScreen.screens.first else { return [] }
        if split {
            let halves = main.visibleFrame.divided(atDistance: floor(main.visibleFrame.width/2), from: .minXEdge)
            return [halves.slice, halves.remainder].enumerated().map { i, rect in
                Desktop(id:"test-\(i)", name:"模拟屏 \(i+1)", frame:rect, safe:rect)
            }
        }
        var result: [Desktop] = []
        for screen in NSScreen.screens {
            if result.contains(where: { $0.frame == screen.frame }) { continue }
            let number = (screen.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? NSNumber)?.uint32Value ?? 0
            var id = "screen-\(number)"
            if let uuid = CGDisplayCreateUUIDFromDisplayID(number)?.takeRetainedValue() {
                id = CFUUIDCreateString(nil,uuid) as String
            }
            if result.contains(where: { $0.id == id }) { id += "-\(number)" }
            result.append(Desktop(id:id, name:screen.localizedName, frame:screen.frame, safe:screen.visibleFrame))
        }
        return result
    }

    func describe(primary: CGRect) -> [String:Any] {
        func bounds(_ r:CGRect) -> [String:Any] {
            ["x":r.minX-primary.minX,"y":primary.maxY-r.maxY,"w":r.width,"h":r.height]
        }
        var description = bounds(frame)
        description["id"] = id
        description["name"] = name
        description["area"] = bounds(safe)
        return description
    }
}

func json(_ value:Any) -> String {
    guard let data=try? JSONSerialization.data(withJSONObject:value,options:[.fragmentsAllowed]),
          let string=String(data:data,encoding:.utf8) else { return "null" }
    return string
}

final class PetView: WKWebView {
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
}
final class Overlay: NSPanel {
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
    override func constrainFrameRect(_ frameRect: NSRect, to screen: NSScreen?) -> NSRect { frameRect }
}

// One transparent panel per physical display works with separate Spaces.
// Only the first view owns the clock, user settings and behaviour.
final class Surface {
    let panel:Overlay
    let web:PetView
    var ready=false
    var active=false
    private var painting=false
    private var pending:String?

    init(_ rect:CGRect,host:Companion,viewer:Bool){
        panel=Overlay(contentRect:rect, styleMask:[.borderless,.nonactivatingPanel], backing:.buffered, defer:false)
        panel.isOpaque=false
        panel.backgroundColor = .clear
        panel.hasShadow=false
        panel.isFloatingPanel=true
        panel.level = .floating
        panel.hidesOnDeactivate=false
        panel.collectionBehavior=[.canJoinAllSpaces,.fullScreenAuxiliary,.ignoresCycle,.stationary]
        panel.ignoresMouseEvents=true
        panel.isReleasedWhenClosed=false
        let config=WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback=[]
        config.userContentController.add(host,name:"host")
        if viewer {
            config.userContentController.addUserScript(WKUserScript(source:"window.justBirdsViewer=true",injectionTime:.atDocumentStart,forMainFrameOnly:true))
        }
        web=PetView(frame:CGRect(origin:.zero,size:rect.size),configuration:config)
        web.navigationDelegate=host
        web.setValue(false,forKey:"drawsBackground")
        web.underPageBackgroundColor = .clear
        web.autoresizingMask=[.width,.height]
        panel.contentView=web
        panel.setFrame(rect,display:false)
        loadPage()
    }
    func loadPage(){
        ready=false;pending=nil;active=false
        panel.ignoresMouseEvents=true
        let root=Bundle.main.resourceURL!.appendingPathComponent("pet")
        web.loadFileURL(root.appendingPathComponent("index.html"),allowingReadAccessTo:root)
    }
    func close(){
        ready=false;pending=nil
        web.configuration.userContentController.removeScriptMessageHandler(forName:"host")
        web.navigationDelegate=nil
        web.stopLoading()
        panel.close()
    }
    // Never build a queue of stale frames on a busy or sleeping screen.
    func paint(_ script:String){
        guard ready else {return}
        if painting { pending=script;return }
        painting=true
        web.evaluateJavaScript(script){ [weak self] _,error in
            guard let self else {return}
            if let error { NSLog("Display: %@",error.localizedDescription) }
            self.painting=false
            if let next=self.pending {self.pending=nil;self.paint(next)}
        }
    }
}
