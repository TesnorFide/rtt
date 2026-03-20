import { DisplayInfo } from '../types';
import { t } from './i18n';

export async function detectDisplays(): Promise<DisplayInfo[]> {
    const displays: DisplayInfo[] = [];
    
    try {
        const requireFunc = (window as any).require;
        
        if (requireFunc) {
            const electron = requireFunc('electron');
            
            if (electron) {
                let screen = null;
                
                if (electron.screen) {
                    screen = electron.screen;
                } else if (electron.remote && electron.remote.screen) {
                    screen = electron.remote.screen;
                }
                
                if (screen) {
                    const allDisplays = screen.getAllDisplays();
                    
                    allDisplays.forEach((display: any, index: number) => {
                        let displayName = t('displays.display') + ` ${index + 1}`;
                        
                        if (display.deviceName) {
                            displayName = display.deviceName.replace(/\\\\\.\\/g, '');
                        } else if (display.name && typeof display.name === 'string') {
                            displayName = display.name;
                        }
                        
                        if (display.id === allDisplays[0]?.id) {
                            displayName = t('displays.mainDisplay');
                        }

                        const physicalWidth = Math.round(display.size?.width || display.bounds.width * display.scaleFactor);
                        const physicalHeight = Math.round(display.size?.height || display.bounds.height * display.scaleFactor);

                        displays.push({
                            id: display.id,
                            name: displayName,
                            bounds: {
                                x: display.bounds.x,
                                y: display.bounds.y,
                                width: physicalWidth,
                                height: physicalHeight
                            },
                            scaleFactor: display.scaleFactor || 1,
                            isPrimary: display.id === allDisplays[0]?.id
                        });
                    });
                    
                    return displays;
                }
            }
        }
    } catch (e) {
        console.error('Error detecting displays:', e);
    }

    return [
        {
            id: 0,
            name: t('displays.mainDisplay'),
            bounds: {
                x: (window.screen as any).availLeft || 0,
                y: (window.screen as any).availTop || 0,
                width: window.screen.availWidth || window.screen.width,
                height: window.screen.availHeight || window.screen.height
            },
            scaleFactor: window.devicePixelRatio || 1,
            isPrimary: true
        }
    ];
}