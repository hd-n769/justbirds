// Draw the app symbol directly into an icon set. Coordinates use a 100 by 100 grid.
import AppKit
func block(_ name:String,_ bytes:Data)->Data {
    var length=UInt32(8+bytes.count).bigEndian
    return Data(name.utf8)+Data(bytes:&length,count:4)+bytes
}
let names=["icp4","ic11","icp5","ic12","ic07","ic13","ic08","ic14","ic09","ic10"]
var bytes=Data(), index=0
for side in [16,32,128,256,512] {
    for scale in 1...2 {
        let n = side * scale
        let rep = NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:n,pixelsHigh:n,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
        let ctx = NSGraphicsContext(bitmapImageRep:rep)!.cgContext
        let k=CGFloat(n)/100
        ctx.translateBy(x:0,y:CGFloat(n));ctx.scaleBy(x:k,y:-k)
        func col(_ rgb:Int)->CGColor { CGColor(red:CGFloat(rgb>>16)/255,green:CGFloat((rgb>>8)&255)/255,blue:CGFloat(rgb&255)/255,alpha:1) }
        func oval(_ x:CGFloat,_ y:CGFloat,_ w:CGFloat,_ h:CGFloat,_ rgb:Int) {
            ctx.setFillColor(col(rgb));ctx.fillEllipse(in:CGRect(x:x,y:y,width:w,height:h))
        }
        let frame=CGPath(roundedRect:CGRect(x:5,y:5,width:90,height:90),cornerWidth:21,cornerHeight:21,transform:nil)
        ctx.addPath(frame);ctx.clip()
        ctx.drawLinearGradient(CGGradient(colorsSpace:CGColorSpaceCreateDeviceRGB(),colors:[col(0x2e755c),col(0x123f3d)] as CFArray,locations:nil)!,start:CGPoint(x:0,y:0),end:CGPoint(x:80,y:100),options:[])
        oval(11,44,78,78,0x91c950);oval(16,17,68,73,0xffe169);oval(17,16,66,70,0xfff389)
        let ink=0x253437
        for x:CGFloat in [32,68] {
            oval(x-4.5,39,9,12,ink);oval(x-2.9,41,3.4,3.4,0xffffff)
            oval(x-5,54,10,6,0x559481);oval(x-2,63,4,5,ink)
            oval((x<50 ? x+4:x-7),69,3.8,4.6,ink)
        }
        ctx.move(to:CGPoint(x:40,y:53));ctx.addQuadCurve(to:CGPoint(x:50,y:71),control:CGPoint(x:40,y:63))
        ctx.addQuadCurve(to:CGPoint(x:60,y:53),control:CGPoint(x:60,y:63));ctx.setFillColor(col(0xd49745));ctx.fillPath()
        oval(39,47,13,10,0x92bad0);oval(48,47,13,10,0x92bad0)
        oval(43,49,3,3,ink);oval(54,49,3,3,ink)
        bytes.append(block(names[index],rep.representation(using:.png,properties:[:])!))
        index+=1
    }
}
try block("icns",bytes).write(to:URL(fileURLWithPath:CommandLine.arguments[1]))
