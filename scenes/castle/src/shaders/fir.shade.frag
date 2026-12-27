// For the shadow map: snow that has fallen casts none.
in vec2 own;
void main(){if(own.y>.96)discard;}
